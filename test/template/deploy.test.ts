import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import type { TestContext } from 'node:test';

const script = fileURLToPath(new URL('../../deploy.sh', import.meta.url));

const stub = `#!/usr/bin/env bash
name="\${0##*/}"
source="$(cat src/frontend/source 2>/dev/null || cat source)"

case "$name $*" in
  *ApiURL*) echo https://api.example.com ;;
  *FrontendBucketName*) echo site-bucket ;;
  *FrontendURL*) echo https://site.example.com ;;
  'npm run production') echo "build $source $API_URL" >> "$CALLS"; exit "$BUILD_STATUS" ;;
  'sam deploy'*) echo "backend $source" >> "$CALLS" ;;
  'aws s3 sync'*) echo "publish $source $4" >> "$CALLS" ;;
esac
`;

const setup = (t: TestContext) => {
  const dir = mkdtempSync(join(tmpdir(), 'deploy-test-'));
  const repo = join(dir, 'repo');
  const bin = join(dir, 'bin');
  const calls = join(dir, 'calls');
  const env = {
    ...process.env,
    PATH: `${bin}:${process.env.PATH}`,
    CALLS: calls,
    BUILD_STATUS: '0',
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_AUTHOR_NAME: 'test',
    GIT_AUTHOR_EMAIL: 'test@example.com',
    GIT_COMMITTER_NAME: 'test',
    GIT_COMMITTER_EMAIL: 'test@example.com',
  };
  const git = (...args: string[]) =>
    execFileSync('git', args, { cwd: repo, env, encoding: 'utf8' });
  const writeSource = (value: string) =>
    writeFileSync(join(repo, 'src/frontend/source'), value);

  t.after(() => rmSync(dir, { recursive: true, force: true }));

  mkdirSync(join(repo, 'src/frontend'), { recursive: true });
  mkdirSync(bin);
  writeFileSync(calls, '');
  copyFileSync(script, join(repo, 'deploy.sh'));

  for (const name of ['aws', 'npm', 'sam']) {
    writeFileSync(join(bin, name), stub, { mode: 0o755 });
  }

  const run = (args: string[], extraEnv?: Record<string, string>) => {
    const result = spawnSync('./deploy.sh', args, {
      cwd: repo,
      env: { ...env, ...extraEnv },
      encoding: 'utf8',
    });

    return {
      ...result,
      calls: readFileSync(calls, 'utf8').split('\n').filter(Boolean),
    };
  };

  return { dir, git, run, writeSource };
};

test('a ref deploys the pushed commit for both halves and leaves no worktree', (t) => {
  const { dir, git, run, writeSource } = setup(t);

  git('init', '--quiet', '--initial-branch=main');
  writeSource('pushed');
  git('add', '.');
  git('commit', '--quiet', '-m', 'pushed');
  git('clone', '--quiet', '--bare', '.', join(dir, 'origin.git'));
  git('remote', 'add', 'origin', join(dir, 'origin.git'));
  writeSource('unpushed');
  git('commit', '--quiet', '-am', 'unpushed');

  const result = run(['main']);

  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(result.calls, [
    'backend pushed',
    'build pushed https://api.example.com',
    'publish pushed s3://site-bucket',
  ]);
  assert.equal(git('worktree', 'list').trim().split('\n').length, 1);
});

test('--local deploys the working tree', (t) => {
  const { run, writeSource } = setup(t);

  writeSource('uncommitted');

  const result = run(['--local']);

  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(result.calls, [
    'backend uncommitted',
    'build uncommitted https://api.example.com',
    'publish uncommitted s3://site-bucket',
  ]);
});

test('a failed frontend build is not published', (t) => {
  const { run, writeSource } = setup(t);

  writeSource('broken');

  const result = run(['--local'], { BUILD_STATUS: '1' });

  assert.notEqual(result.status, 0);
  assert.deepEqual(result.calls, [
    'backend broken',
    'build broken https://api.example.com',
  ]);
});

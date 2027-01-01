#!/usr/bin/env bash
set -euo pipefail

STACK_NAME="${STACK_NAME:-text-to-speech}"
export AWS_REGION="${AWS_REGION:-us-west-2}"
export SAM_CLI_TELEMETRY=0

main() {
  cd "$(dirname "${BASH_SOURCE[0]}")"

  if (($# > 1)) || [[ "${1:-}" == -* && "$1" != "--local" ]]; then
    fail "Usage: ./deploy.sh [<sha-or-branch> | --local]"
  fi

  if [[ "${1:-}" == "--local" ]]; then
    echo "Deploying the working tree to $STACK_NAME"
  else
    switch_to_clean_checkout "${1:-main}"
  fi

  deploy_backend
  deploy_frontend

  echo "Deployed to $(stack_output FrontendURL)"
}

switch_to_clean_checkout() {
  local ref="$1" commit

  git fetch origin

  commit="$(find_commit "origin/$ref" || find_commit "$ref")" ||
    fail "Can't find a commit for '$ref'"

  echo "Deploying $commit ($ref) to $STACK_NAME"

  repo="$PWD"
  checkout="$(mktemp -d)"
  trap remove_checkout EXIT

  git worktree add --quiet --detach "$checkout" "$commit"
  cd "$checkout"
}

find_commit() {
  git rev-parse --verify --quiet "$1^{commit}"
}

remove_checkout() {
  cd "$repo"
  git worktree remove --force "$checkout"
}

deploy_backend() {
  sam build
  sam deploy \
    --stack-name "$STACK_NAME" \
    --region "$AWS_REGION" \
    --resolve-s3 \
    --s3-prefix "$STACK_NAME" \
    --capabilities CAPABILITY_NAMED_IAM \
    --no-confirm-changeset \
    --no-fail-on-empty-changeset
}

deploy_frontend() {
  local api_url bucket

  api_url="$(stack_output ApiURL)"
  bucket="$(stack_output FrontendBucketName)"

  cd src/frontend
  npm ci --include=dev
  API_URL="$api_url" npm run production

  aws s3 sync build "s3://$bucket" \
    --cache-control 'max-age=0, must-revalidate, public' \
    --no-progress \
    --delete
}

stack_output() {
  local value

  value="$(aws cloudformation describe-stacks \
    --stack-name "$STACK_NAME" \
    --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue | [0]" \
    --output text)"

  if [[ -z "$value" || "$value" == "None" ]]; then
    fail "Stack $STACK_NAME has no $1 output"
  fi

  echo "$value"
}

fail() {
  echo "$1" >&2
  exit 1
}

main "$@"

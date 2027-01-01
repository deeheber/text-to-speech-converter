# text-to-speech-converter

- **One frontend test file:** `npx --prefix src/frontend vitest run --root src/frontend <path>`. Without `--root`, Vitest won't find its config.
- **Don't run unless asked:** `sam build`, `sam deploy`, `aws` commands, or `npm run production` (it overwrites the gitignored `src/frontend/src/config.js`).
- **Style:** separate validation, setup, side effects and assertions with blank lines.
- **Frontend tests:** don't import `index.jsx` or `config.js`; `config.js` is missing from a fresh clone.

## Security

- Never log the raw event; it carries the `Authorization` header. Log only `requestId` and `routeKey`. (`src/WebsiteBuildTrigger` is exempt.)
- In `src/Auth/`, never log headers, bodies, passwords, tokens or keys. Log errors by `err.name`.
- Compare credentials only with `crypto.timingSafeEqual`. Keep token code in `src/Auth/token.mjs`, with no JWT libraries.
- Never put secret values in `template.yaml`, `config.js` or source. Lambdas get ARNs only.
- The frontend stores only the token, never the password. No `sessionStorage`, cookies or logged credentials.

# Contributing to GitScope

Bug reports, ideas and pull requests are welcome.

## Before you start

- For a small fix, open a pull request directly.
- For anything larger, open an issue first so we can agree on the approach.
- To report a vulnerability, follow [SECURITY.md](SECURITY.md) instead of opening an issue.

## Setup

Follow [Getting Started](README.md#-getting-started) in the README. You need Node.js 22 or higher. Supabase keys are only needed for signing in and saving items.

## Making a change

1. Fork the repository and create a branch from `main`.
2. Keep each pull request to one change.
3. Run the same checks that run on every pull request:

   ```bash
   npm test
   npm run build
   ```

4. Describe what changed and why. Add a screenshot if the interface changed.

## Guidelines

- Scores must come from real GitHub data. Never estimate or invent a number, and show when data is missing.
- If you change how scoring works, add or update a test in `src/tests`.
- Never commit tokens or keys. Anything that starts with `VITE_` ends up in the public JavaScript bundle.

By taking part, you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).

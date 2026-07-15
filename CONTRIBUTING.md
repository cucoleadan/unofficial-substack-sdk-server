# Contributing

Thanks for contributing to Unofficial Substack SDK Server.

## Development setup

Install Bun 1.2.19 or newer, then run:

```sh
bun install --frozen-lockfile
bun run test:all
```

Tests use a mocked SDK client. Do not add a real Substack token, browser cookie, subscriber record, or private publication data to the repository, test fixtures, issues, or pull requests.

## Making a change

1. Keep each change focused.
2. Add or update a test whenever route behavior, validation, or security changes.
3. Run `bun run test:all` before opening a pull request.
4. Update the README and OpenAPI document whenever a route or configuration setting changes.
5. Preserve the default-deny posture for write-capable operations.

## Pull requests

Use a descriptive title, explain the user-facing change, and note any interaction with the observed Substack API. By contributing, you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).

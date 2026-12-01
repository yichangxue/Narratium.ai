# Contributing

Thanks for wanting to improve this project. It is maintained as a personal
project shared openly — no commercial goals, no contributor license agreement.

---

## Before you start

- Read `FORK-NOTICE.md` for the project's origin and what the original license
  requires us to keep.
- Read `SECURITY.md` if you are touching anything that handles API keys, model
  output, or third-party content.

## Contribution process

1. Fork this repository (or branch off `main` if you have write access).
2. Create a topic branch.
3. Make your change with a clear commit message, **signed off** (see below).
4. Run the checks that apply to your change (see "Local checks").
5. Open a pull request describing what changed and how you verified it.

## Sign-off (DCO)

This project uses the [Developer Certificate of Origin 1.1](DCO) instead of a
CLA. There is nothing to sign and no bot to wait for — you just certify that you
have the right to submit the contribution by adding a `Signed-off-by` line:

```bash
git commit -s -m "fix: describe the change"
```

Forgot it? `git commit --amend -s --no-edit` fixes the last commit; for several
commits use `git rebase --signoff main`.

We deliberately do **not** ask contributors to assign copyright or grant
commercial relicensing rights. The project stays under the license in
`LICENSE`.

## Local checks

```bash
pnpm install --frozen-lockfile
pnpm lint
pnpm test
pnpm build
```

If your change touches user-facing behaviour, the browser checks are worth
running too (they drive a locally installed Edge/Chrome, no download):

```bash
pnpm build
npx serve out -l 3120                       # keep this terminal open

# in another terminal
npm install --prefix "$TEMP/verify" playwright-core
NODE_PATH="$TEMP/verify/node_modules" BASE=http://localhost:3120 node scripts/verify-offline.mjs
NODE_PATH="$TEMP/verify/node_modules" BASE=http://localhost:3120 node scripts/verify-user-journey.mjs
NODE_PATH="$TEMP/verify/node_modules" BASE=http://localhost:3120 node scripts/verify-chat.mjs
```

See `docs/handoff/INDEX.md` for what each script covers.

## Code style

- Match the surrounding code; the repo lints with ESLint 9 (`pnpm lint`).
- Keep comments for *why*, not *what*.
- Prefer small, focused diffs — easier to review and to revert.
- New user-visible strings need both `zh` and `en` entries in `app/i18n/locales/`.

## Issues and requests

Open an issue on the repository's issue tracker. For security problems, follow
`SECURITY.md` instead of opening a public issue.

## Community

Be decent to each other. Disagreement about code is fine; contempt is not.

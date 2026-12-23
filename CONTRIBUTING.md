# Contributing

Corrections of the data are the most useful thing you can send, and you do not need to write code for them.

## Correct the data

Open an issue with the form "Data correction". It asks for what is wrong, what is right, and **a link to an official source**: a
gazette, a notice, or a page on a `.gov.bd` site. Without a source we cannot change anything, even when we believe you.

To make the change yourself, never edit `dist/` or the `data` folders inside the packages. Those are written by the build.

- A holiday: `data/calendar/holidays/<year>.yaml`, and the notice in `documents.yaml`. [The runbook](RUNBOOK.md) has the steps.
- A name, a link or an end date of a place: a row in `data/overrides.csv`, with the reason and the link.
- Another spelling that people search for: a row in `data/geo/aliases.csv` with the source `deshkit`.

Then, in `pipeline/`: `uv run deshkit-pipeline geography` (for places), `diff`, `bump` and `check`.

**Never put a real phone number, NID or other personal number in an issue, a test or a file.** Use made-up ones, such as
`01700000000`.

We cannot take data from Google Maps, from OpenStreetMap (its licence is not compatible with ours), from SWIFT, or from sites that
do not allow it.

## Change the code

You need Node.js 22.23 or later with pnpm 12, Python 3.11 or later with [uv](https://docs.astral.sh/uv/), and Docker for PHP.

```sh
pnpm install
tools/check.sh          # every check; --full also builds and installs the packages
```

- **The three libraries must stay the same.** Behaviour is written down in `conformance/`, and every language runs those files. For a
  new function or a fix, add cases there first, then change all three.
- **Never change an expected value to make a test pass.** If one is wrong, say why in the pull request, with a source.
- The libraries take no dependencies, and have limits for size and speed (`tools/budgets.mjs`).
- Every example in the documentation runs: `node tools/docs-test.mjs`.
- A choice that others will ask about gets a short record in `docs/decisions/`.

Sign your commits off (`git commit -s`). That says that you may give us the change under our licences: see
[developercertificate.org](https://developercertificate.org/). There is no other agreement to sign.

A port to another language is welcome. Start from the files in `conformance/`, and open an issue first.

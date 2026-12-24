# What the owner decides or checks before 1.0

Only the owner can tick something here. Everything else that can be tested is tested: see `tools/check.sh --full`.

## Read

- [ ] **Bangla.** `node tools/review-sheet.mjs > build/review-sheet.md` writes one page with all of it: names of places, universities, stations, airports, holidays
      and banks, number words, dates, cheque amounts, and the messages of the Laravel package. Look closely at these:
  - The spelling of 15, 16, 17, 28, 35, 37, 44, 52, 53, 56, 66 and 88, where another library differs (`docs/oracles.md`).
  - The English names of 35 railway stations, which were written by hand from the Bangla (marked in the sheet).
  - লক্ষ and not লাখ, and দুইশত and not দুই শত ([decision 0009](decisions/0009-bangla-number-words.md)).
- [ ] **`README.bn.md`**, and the Bangla in `.github/ISSUE_TEMPLATE/data-correction.yml`.
- [ ] **The data as a whole:** what is missing or uncertain, in [sources-report.md](sources-report.md).
- [ ] **The licences:** MIT for code, CC BY 4.0 for data, and the text of `attribution()`.
- [ ] **The expected values** in `conformance/`. They were written by the JavaScript library and compared with the other two, official documents and
      independent libraries. A person should read at least the dates, the money and the phone numbers.

## Decide

Decided on 2026-12-23: [decision 0012](decisions/0012-post-office-links.md) about the upazila of post offices, and five small corrections of
the data, with the 13 expected values that they change. The repository will be `iamaaasif/deshkit`.

- [ ] **Six new upazilas** of 2026 are missing, because no source says which unions they have ([sources-report.md](sources-report.md)). Wait for
      the gazettes, or add them now without unions, as Ruhia and Bhulli were?
- [ ] **The four new datasets:** what is in them and where they come from, in [decision 0013](decisions/0013-population-and-transport.md).
- [ ] **A message to the maintainer of nuhil/bangladesh-geocode?** Deshkit uses its Bangla names and union list, and has corrections for it.
- [ ] **A public API or MCP address?** Not part of 1.0. It costs money and needs someone to watch it.

## Try

- [ ] The MCP server in Claude Desktop or Claude Code: `claude mcp add deshkit -- node <this folder>/packages/mcp/dist/bin.mjs`, and ask it the question in
      `packages/mcp/README.md`.
- [ ] The WooCommerce example in a real shop. It is only tested with stand-ins for WooCommerce.
- [ ] If you like, `tools/mcp-eval.ts`. It asks an assistant 35 questions with and without the server, and that costs money.

## Approve, one at a time

`RUNBOOK.md` has the steps under "Release". Each line is a yes of its own.

- [x] Create the GitHub repository and push (approved and done on 2026-12-24)
- [ ] npm: `deshkit`, `@deshkit/boundaries`, `@deshkit/mcp`
- [ ] PyPI: `deshkit`
- [ ] Packagist: `deshkit/deshkit` and `deshkit/laravel`, with their two repositories
- [ ] The Docker image
- [ ] The GitHub release with the data file
- [ ] The documentation website
- [ ] The MCP registry
- [ ] The starter issues in [first-issues.md](first-issues.md)
- [ ] Any announcement

After the first release, take "Not released yet" out of `README.md`, `README.bn.md` and `CHANGELOG.md`.

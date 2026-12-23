# What the owner decides or checks before 1.0

Nothing here is ticked, because only the owner can do it. Everything else that can be tested is tested: see `tools/check.sh --full`.

## Read

- [ ] **Bangla.** `node tools/review-sheet.mjs > build/review-sheet.md` writes one page with all of it: names of places, holidays and banks, number
      words, dates, cheque amounts, and the messages of the Laravel package. Look closely at these:
  - The spelling of 15, 16, 17, 28, 35, 37, 44, 52, 53, 56, 66 and 88, where another library differs (`docs/oracles.md`).
  - লক্ষ and not লাখ, and দুইশত and not দুই শত ([decision 0009](decisions/0009-bangla-number-words.md)).
- [ ] **`README.bn.md`**, and the Bangla in `.github/ISSUE_TEMPLATE/data-correction.yml`.
- [ ] **The data as a whole:** what is missing or uncertain, in [sources-report.md](sources-report.md).
- [ ] **The licences:** MIT for code, CC BY 4.0 for data, and the text of `attribution()`.
- [ ] **The expected values** in `conformance/`. They were written by the JavaScript library and compared with the other two, official documents and
      independent libraries. A person should read at least the dates, the money and the phone numbers.

## Decide

- [ ] **The branch `fix/post-office-links`** (read it with
      `git show fix/post-office-links:docs/decisions/0012-post-office-links.md`).
      On `main`, 80 post offices are linked to an upazila by a point that several thanas share, and about 4 in 5 of these links are
      probably wrong: postcode 3500, the centre of Cumilla, says Barura. The branch corrects this, and with it three expected values, which
      nobody but the owner may change. It should be in 1.0.
- [ ] **The branch `fix/expected-values`**: small corrections from the last review. Each one is a commit of its own, and changes an expected
      value: the spelling of Ruhia (রুহিয়া), the apostrophe in Cox's Bazar Sadar, the Bangla name of Standard Islami Bank, the full name of
      17 March, the sources of two bank closures, and a note that landline area codes are old ones.
- [ ] **Six new upazilas** of 2026 are missing, because no source says which unions they have ([sources-report.md](sources-report.md)). Wait for
      the gazettes, or add them now without unions, as Ruhia and Bhulli were?
- [ ] **The GitHub name.** `deshkit/deshkit` is only a stand-in. `node tools/set-repository.mjs owner/name` changes it everywhere.
- [ ] **A message to the maintainer of nuhil/bangladesh-geocode?** Deshkit uses its Bangla names and union list, and has corrections for it.
- [ ] **A public API or MCP address?** Not part of 1.0. It costs money and needs someone to watch it.

## Try

- [ ] The MCP server in Claude Desktop or Claude Code: `claude mcp add deshkit -- node <this folder>/packages/mcp/dist/bin.mjs`, and ask it the question in
      `packages/mcp/README.md`.
- [ ] The WooCommerce example in a real shop. It is only tested with stand-ins for WooCommerce.
- [ ] If you like, `tools/mcp-eval.ts`. It asks an assistant 30 questions with and without the server, and that costs money.

## Approve, one at a time

`RUNBOOK.md` has the steps under "Release". Each line is a yes of its own.

- [ ] Create the GitHub repository and push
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

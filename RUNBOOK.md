# Runbook

How to keep the data right. Every step ends with a commit that another person can read. Nothing here publishes anything:
see [Release](#release).

Run commands from `pipeline/`, as `uv run deshkit-pipeline <command>`.

| When | What |
| --- | --- |
| 1st of each month | The workflow `data-update` opens a pull request if a source changed |
| 3 days before a holiday that depends on the moon | The workflow `moon-reminder` opens an issue |
| November and December | [Next year's holidays](#next-years-holidays) |
| A notice declares or moves a day off | [A single day off](#a-single-day-off) |
| Every 3 months | Compare `data/finance/banks.csv` with the list of Bangladesh Bank |
| Every 3 months | Compare `data/education/universities.csv` with the [lists of the University Grants Commission](http://www.ugc-universities.gov.bd) |
| Once a year | Compare `data/telecom/` with the numbering plan of the BTRC |

## The moon was sighted

The gazette gives lunar holidays before anyone has seen the moon. Until then they have the status `scheduled`.

1. Find the announcement. Best is the notice that moved the holiday, or Bangladesh Bank's circular. A news report will do for
   now, and then the row needs `verified: false`.
2. Add the document to `data/calendar/documents.yaml`, with its address and, for a notice, the SHA-256 of the file.
3. Edit `data/calendar/holidays/<year>.yaml`:
   - The date was right: add `status: confirmed` and `documents: [<id>]`.
   - It moved: change `date`, and add `status: changed`, `scheduled_date: <old date>` and `documents: [<id>]`.
   - Days off around Eid move with it. Change each row that the notice changes, and only those.
4. When every lunar date of the year is settled, set `moon_dates_final: true`.
5. Run `diff`. The list must have these holidays and nothing else.
6. Run `bump`. It gives the data its next version, writes the new data into the packages, and adds an entry to
   `data/CHANGES.md`. Read and edit the entry. Then `check` must pass.
7. Correct the [expected values](#expected-values-in-the-tests) that have the old date, and commit.

```yaml
- {date: 2027-03-11, key: eid_ul_fitr, status: changed, scheduled_date: 2027-03-10, documents: [moon-2027-03-09]}
```

## Next year's holidays

1. When the cabinet approves the list, copy the last year file and enter the dates from news reports, all with
   `verified: false`. Set `moon_dates_final: false`.
2. When the gazette and the circular of Bangladesh Bank are out, add both to `documents.yaml`, and run `fetch gov-notices`.
3. Read every row again in the documents, take out `verified: false`, and enter the printed totals under `totals`.
4. Run `verify-holidays`. It reads the PDFs and compares every date. Explain a misprint under `misprints`.
5. Add the year to `data/expectations.yaml`. Run `diff`, `bump` and `check`, and commit.

## A single day off

Put it under `special` with what it closes and the notice, or under `general` with `status: cancelled` when it is taken back. Never
delete the row of a holiday that was announced: people look up old dates.

## The monthly update

`update` downloads every source, rebuilds the places, compares, and writes `reports/update.md` and `reports/diff.json`. It exits
with 1 if a source failed or a check did.

Read the report from the top:

- **Changes.** Is each new name a real change or a mistake in the source? Look at the official website of the place. Undo a mistake
  with a row in `data/overrides.csv`, with the reason and a link.
- **No longer in the source, kept.** A source that loses a record says nothing about the place. If it was really abolished or
  merged, add `valid_to` or `replaced_by` in `overrides.csv`. Never delete it.
- **Matches nothing now.** An override that is no longer needed. Take it out.

Then run `bump` and `check`, correct the [expected values](#expected-values-in-the-tests), and commit.

## Expected values in the tests

The files in `conformance/` say what the libraries must answer, in all three languages. After a change in the data, the cases
about the changed records fail. That is right: a person has to agree to each new answer.

1. Run `tools/check.sh`. Look at each case that fails. If it is not about a record in `diff`, stop: that is a bug, not new data.
2. Take the `expect` out of those cases, and only those. `node tools/make-vectors.mjs conformance/vectors/<file>.json` (or
   `node tools/make-cli-vectors.mjs`) fills them in again. It never touches a case that has one.
3. Read `git diff conformance`. Every new value must match the notice or the source. The commit message gives the reason.

## A source changed its format

`FAILED ... SourceFormatChanged` means that a file or column that we read is gone. The last good copy stays in use, so there is no
hurry. Look at the new file, change the module in `pipeline/src/deshkit_pipeline/fetch/`, and add the new form to `tests/test_fetch.py`.
If the licence changed, stop. Do not use the new file before someone has read the new licence.

`FAILED ... FetchFailed` with a certificate error is a problem of the website. Do not turn off the check. Wait, or ask the publisher.

## A newer version

Two sources are read at a fixed version (`pin` in `data/sources.yaml`). To move, change the pin, run `update`, and review the
report as above. For CLDR, also run `python tools/oracles/check.py` and compare the number formats.

## A mistake in released data

1. Fix it in `data/`, in `overrides.csv` for a value that comes from a source.
2. Run `diff`, `bump` and `check`. Say in `data/CHANGES.md` what was wrong and since when.
3. Release the same day if someone could miss a payment or a deadline, such as a wrong holiday. Otherwise it can wait for the next
   release.
4. A bad package version is never deleted: mark it as deprecated (npm), yanked (PyPI) or abandoned, and release a new one.

## Release

The workflow `release` publishes one thing at a time, and only when a maintainer starts it by hand on a version tag. The owner reads what
changed and approves each destination by itself. Nobody else publishes.

### Once, before the first release

1. Choose the GitHub name. Run `node tools/set-repository.mjs owner/name` and `node tools/docs-reference.ts`, and commit.
2. On GitHub, make the environments `npm`, `pypi`, `docker`, `github-release`, `github-pages`, `php` and `mcp-registry`. **Give each one a
   required reviewer.** On a free plan that only works in a public repository. The workflow stops when an environment has none.
3. In the settings of the repository, under Actions, allow GitHub Actions to create pull requests: the monthly data update opens one.
   Under Security, turn on private vulnerability reporting, because `SECURITY.md` sends people there, and the dependency graph, which
   the check `licences` needs on pull requests.
4. npm: make the organisation `deshkit`. npm only knows a trusted publisher for a package that exists, so the owner publishes a
   pre-release from their own computer. Set the version to `1.0.0-rc.1`, run `tools/release-build.sh`, and give the three files in
   `build/release/npm` to `npm publish <file> --access public --tag next`, `deshkit` first and `mcp` last. Then add this repository,
   `release.yml` and the environment `npm` as the trusted publisher of each package, and allow `npm publish`.
5. PyPI: add a pending publisher for `deshkit` with this repository, `release.yml` and the environment `pypi`. It does not keep the name for
   us until the first release.
6. Packagist reads the root of a repository, so make `deshkit-php` and `deshkit-laravel`, empty. Put a token that can write to only these two
   into the environment `php` as `PHP_REPOSITORIES_TOKEN`. After the first `php` release, submit both to Packagist.
7. Pages: choose "GitHub Actions" as the source.

### Every release

1. `node tools/version.mjs 1.2.3`, and write what changed in `CHANGELOG.md`.
2. Every check passes in a fresh clone: `tools/check.sh --full`.
3. `tools/release-build.sh` builds everything into `build/release`, and `tools/release-test.sh` publishes it to a registry on this
   computer and installs it from there. Read `diff.json` in the data file.
4. Commit, and tag it `v1.2.3`. The tag publishes nothing.
5. Start the workflow `release` on the tag with `nothing`. When it passes, start it again for each destination: `npm`, `pypi`, `docker`,
   `github-release`, `docs`, `php`, and `mcp-registry` last, because it looks for the package on npm. GitHub asks you to approve
   each one. If one stops halfway, start it again: `npm` leaves out what is there already.

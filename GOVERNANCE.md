# How decisions are made

Deshkit is an independent project. Abdullah Al Asif started it and is the maintainer. When there are more maintainers, this page
will name them.

## Data

1. **The official source wins:** a gazette or a notice of the government, the Bangladesh Bureau of Statistics for codes and places,
   Bangladesh Bank for banks and bank holidays, and the University Grants Commission for universities.
2. **When two official sources disagree,** we use the newer one from the office that is responsible, and write down the other in
   `docs/sources-report.md` or `data/overrides.csv`.
3. **News is a stand-in** until the official document is found. Such a record says `verified: false`.
4. **Without a source, the field stays empty.** We do not guess.
5. **Nothing is deleted.** A place that is abolished, or a holiday that is cancelled, stays with that status.
6. **Spelling of names** follows the source. Other spellings become aliases, so that searching for them works.

Every change of data needs a pull request that a maintainer has read. Workflows prepare changes and never merge them.

## Code

The three libraries behave the same. The files in `conformance/` decide what is right. A change of behaviour needs a new major
version, and a new function needs all three languages.

Larger choices are written down in `docs/decisions/`, with the reasons. To reopen one, bring something that was not known then.

## Versions

Packages follow [semantic versioning](https://semver.org). The data has its own version, such as `2026.12.0`: year, month, number. A
release that only has new data is a minor version of the packages.

## Releases

Only the maintainer publishes, and approves each place by itself: npm, PyPI, Packagist, the container image, the files, and the website.

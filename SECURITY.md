# Security

**Tell us in private.** On GitHub, open the Security page of this repository and choose "Report a vulnerability". Please do not open a
public issue. We answer within 7 days, and tell you when it is fixed. If you want, we name you in the release notes.

The newest version of each package gets fixes.

## What counts

- The API server or the MCP server can be crashed, slowed down much, or made to read or send something it should not.
- A check such as `validateNid` or `parsePhone` hangs on some text.
- Something that a user sent, such as a phone number, ends up in a log or an answer to someone else.
- A package or the release process could be changed by someone who should not be able to.

A wrong name, date or postcode is not a security problem. Please open a "Data correction" issue for it.

[What was checked before 1.0](docs/security-review.md), and what is left.

## What we promise

- The libraries use no network and collect nothing. The servers store nothing, and their logs have no addresses, bodies or numbers.
- **A check says only that a number has the right form.** Never use it to find out who someone is, or to decide that a document is real.

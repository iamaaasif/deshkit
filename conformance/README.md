# Conformance vectors

Every library runs every file in `vectors/`, and all of them must pass in all three languages.

```json
{ "area": "calendar", "cases": [
  { "id": "bb-2019-11-19", "fn": "to_bangla_date", "args": { "date": "2019-11-19" }, "expect": { "year": 1426 }, "source": "..." },
  { "id": "bad-day", "fn": "from_bangla_date", "args": { "year": 1432, "month": 11, "day": 30 }, "error": "invalid_date" }
] }
```

- `fn` and `args` use snake_case names. JS and PHP runners turn them into camelCase.
- `expect` is compared key by key: every key in it must match exactly, and extra keys in the result are ignored.
- `error` is the `kind` of the error that must be raised.
- `source` says where an expected value came from, when it is not worked out from the rules.
- A runner must fail on a function it does not know. Never skip a case.
- Never change an expected value just to make a test pass.

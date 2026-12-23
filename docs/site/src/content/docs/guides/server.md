---
title: "API server"
description: "Run the API, or write it as files"
editUrl: false
---

<!-- Written by tools/docs-reference.ts. Do not edit. -->

The data over HTTP, for programs in any language. The same answers can also be written as plain files for any web host.

```sh
docker build -f api/server/Dockerfile -t deshkit-api .
docker run --rm -p 8080:8080 --read-only deshkit-api
curl localhost:8080/v1/districts/ds-2019.json
```

`/openapi.json` describes every address, for tools such as Postman or a client generator. [`compose.yaml`](https://github.com/iamaaasif/deshkit/blob/main/api/server/compose.yaml) runs it with HTTPS behind
Caddy.

| Setting | Default | |
| --- | --- | --- |
| `PORT`, `HOST` | `8080`, `0.0.0.0` | Where it listens |
| `RATE_LIMIT` | `300` | Requests a minute for each client. `0` for no limit |
| `TRUSTED_PROXIES` | `0` | How many proxies of yours are in front. Needed to tell clients apart behind one |
| `POST_ORIGINS` | none | Websites that may send numbers to be checked, separated by commas |
| `MAX_BODY` | `524288` | The largest request in bytes |
| `LOG` | on | `off` for no log. The log never has addresses, bodies or who asked |

Phone numbers and IDs are only taken in the body of a POST request, because web addresses end up in logs. Nothing is stored.

**As files, without a server:** `node api/server/src/static.ts <folder>` writes about 8,000 JSON files with the same addresses
and content.

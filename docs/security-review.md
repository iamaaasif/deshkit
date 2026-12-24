# Security review before 1.0

2026-12-23. Done by the AI assistant that wrote most of the code, and by two more that had not seen it before. **No person with a
background in security has looked at it yet.** The servers ran on this computer only, never on the internet.

## What was looked at

- Every input of the HTTP API and the MCP server: size, count, types, encoding, repeated and unknown parameters, headers, slow and
  silent clients, many requests on one connection.
- Whether something that a user sent can end up in a log, an error, a cache or an address.
- The checks and parsers with texts of 20,000 to 40,000 characters. None took longer than 40 ms.
- The workflows: rights, pinned actions, what can publish and who has to agree. `actionlint` and `zizmor` run on them.
- The packages: contents, licences, and known holes in what they depend on.

## What was found and fixed

| Found | Now |
| --- | --- |
| One client could fill the server's memory within its limit of requests, by asking for a large file many times and reading nothing | Kept answers are sent without a copy, 50 unread answers for each client, and a silent connection is closed after 20 to 40 seconds. The same attack now takes about 1 MB |
| One MCP request could hold 100 calls and count as one | One message for each request |
| A listening client could take all places for MCP streams | 20 open requests for each client |
| An empty `DESHKIT_MCP_TOKEN` started a server without a password | It refuses to start |
| `--host 127.0.0.2` turned off the checks that keep websites away | All of 127.x.x.x counts as this computer. A public address without `--allowed-hosts` gives a warning |
| Behind a proxy that adds the port, each connection counted as a new client | The port is left out |
| Addresses with `%` could fill the memory for kept answers | Only the addresses of the static files are kept |
| A wrong address with `If-None-Match` gave 304 | The request is checked first |
| A missing GitHub environment would let a release go out without anyone's yes | The release stops unless the environment asks a person |
| The monthly update read downloaded files in a job that could write to the repository | Reading and writing are two jobs |

## What is left

- The build tools of the documentation site have known holes in two packages for reading CSS and HTML. They only read our own files, and
  nothing of them is published.
- The workflow `release` has not run on GitHub yet. It builds the arm64 image with an emulator, and that has not been tried.
- Anyone can send many requests from many addresses. A public server needs a proxy or a service in front that deals with that.
- The server's limit counts an IPv6 /64 or an IPv4 address as one client, so people behind one shared address share a limit.

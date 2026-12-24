---
title: "AI assistants (MCP)"
description: "Give an assistant the data through the MCP server"
editUrl: false
---

<!-- Written by tools/docs-reference.ts. Do not edit. -->

An MCP server that gives AI assistants reference data for Bangladesh: places, postcodes, holidays, Bangla dates, taka, and the
form of phone numbers and IDs. It works offline, needs no key, and stores nothing.

## Set it up

Claude Desktop, Cursor and most other programs read this from their settings:

```json
{
  "mcpServers": {
    "deshkit": { "command": "npx", "args": ["-y", "@deshkit/mcp"] }
  }
}
```

Claude Code: `claude mcp add deshkit -- npx -y @deshkit/mcp`

VS Code, in `.vscode/mcp.json`:

```json
{ "servers": { "deshkit": { "command": "npx", "args": ["-y", "@deshkit/mcp"] } } }
```

Then ask, for example: *Which working days are there between 5 and 15 March 2027 in Bangladesh? Which of the dates can still change?*

## Tools

| Tool | What it answers |
| --- | --- |
| `search_places` | Which place has this name? Bangla or English, former names and small mistakes too |
| `get_place` | Everything about a place, by Deshkit id, BBS code or ISO code |
| `list_children` | The districts of a division, the upazilas of a district, and so on |
| `nearest_place` | Which upazila or city corporation is this point in? |
| `lookup_postcode`, `search_post_offices` | Which area has this postcode, and which postcode has this area? |
| `get_population` | How many people live there? Which district has the most? |
| `search_facilities` | Universities, railway and metro stations and airports, by name, code or district |
| `get_holidays` | The holidays of a year, and which of them depend on the moon |
| `check_working_day` | Are offices or banks open that day? When are they open next? |
| `convert_date` | Gregorian to Bangla date and back |
| `format_money`, `number_to_words` | ৳12,34,567.50, and words for a cheque |
| `validate_identifier`, `phone_info` | Does this number have the right form? Never whose it is |
| `list_datasets` | What data there is, how old it is, and where it comes from |

Resources: `deshkit://datasets/{name}`, `deshkit://attribution` and `deshkit://changelog`. Prompts: `bd_address_form` and
`holiday_planner`.

## On a server

`npx -y @deshkit/mcp --http --port 8787` serves `http://127.0.0.1:8787/mcp` for programs on the same computer. For others, put it
behind a proxy with HTTPS:

```sh
DESHKIT_MCP_TOKEN=<a long random text> npx -y @deshkit/mcp --http --host 0.0.0.0 \
  --allowed-hosts mcp.example.com --trusted-proxies 1
```

Assistants that only accept a web address, such as connectors in ChatGPT and claude.ai, need this form. Leave the token out for a
public server: the data is public anyway. Each client may make 120 requests a minute; change it with `--rate-limit`.

It speaks the MCP versions 2026-07-28 and 2025-11-25.

Code: MIT. Data: CC BY 4.0. See `ATTRIBUTION.md`.

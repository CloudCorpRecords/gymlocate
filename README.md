# gymlocate

Find gyms and drop-in classes: details, schedules, prices and trial links. gymlocate is a local forwarding client for the hosted MCP service at hellogymmy.com: it answers `tools/list` on your own machine from the captured tool definitions and forwards every call to the service, returning the answers exactly as they come back. The start_trial tool returns the vendor's trial-booking link; nothing is booked or charged through the tool.

## The tools

- **`search_gyms`** — Find gyms and studios (CrossFit, HYROX, fitness, yoga, pilates, boxing, martial arts, dance) in France and Europe, near a point or by name, city or postcode.
- **`get_gym`** — Details of a Gymmy gym: description, address, opening hours, sites, how to book, page and join links. Required: `gym`.
- **`get_schedule`** — Upcoming classes of a Gymmy gym (next 14 days): time, duration, spots left, and a booking link with the class already picked. Required: `gym`.
- **`get_prices`** — Memberships, class packs and trial offers of a Gymmy gym with prices in EUR and a direct sign-up link per offer. Required: `gym`.
- **`search_classes`** — Classes open to visitors right now at Gymmy gyms that accept drop-ins from anywhere (trial, single class or class pack), near a place or point, optionally one day or one kind of class ('hyrox', 'yoga').
- **`start_trial`** — Gives the link to book a trial class at a Gymmy gym, with the trial offer and optionally the class already picked. Required: `gym`.

## Install and run

As an MCP server via npm:

```bash
npx -y @reneturcios/gymlocate mcp
```

MCP client configuration:

```json
{
  "mcpServers": {
    "gymlocate": {
      "command": "npx",
      "args": ["-y", "@reneturcios/gymlocate", "mcp"]
    }
  }
}
```

As a container:

```bash
docker run -i ghcr.io/cloudcorprecords/gymlocate
docker run --rm ghcr.io/cloudcorprecords/gymlocate search_gyms '<json-args>'
```

## CLI

One binary serves both the command line and the MCP server. Each tool is a subcommand taking a single JSON string with that tool's arguments:

```bash
gymlocate search_gyms '{}'
gymlocate get_gym '{"gym":"test gym"}'
gymlocate --version
```

Exit codes: `0` when the forwarded call succeeds, `1` when the upstream result is an error, and `2` for usage problems such as an unknown subcommand or a malformed JSON argument.

## Configuration

- `UPSTREAM_BASE_URL` — Overrides the upstream endpoint. The default is the pinned hosted endpoint, `https://hellogymmy.com/api/mcp`. (The override variable is a reconstruction added by this rebuild.)

The upstream registry record declares no headers on its remote, so gymlocate sends no authentication header of any kind — the calls are keyless.

Upstream failures — a JSON-RPC error from the service, a non-2xx response, an unreadable body, or a request that fails outright — are reported to the caller as an error result whose text starts with `gymlocate error:`.

## How forwarding works

The first forwarded call opens a session: an `initialize` request (protocol version `2025-03-26`), followed by a `notifications/initialized` notification, then the `tools/call` itself. If the service answers the initialize request with an `Mcp-Session-Id` header, that value is carried on every later request, and the open session is reused for the rest of the process. Replies are accepted either as plain JSON or as server-sent events. Successful results pass through verbatim, including any `isError` flag and any extra fields the service includes. The kept captured surface is 6 tools.

## Development

```bash
npm install
npm run build   # tsc -> dist/ (dist/cli.js is the bin)
npm test        # tsx --test test/*.test.ts — stubbed upstream, no network
npm run dev     # run the CLI from source
```

The test suite checks the served tool list against the captured fixture, exercises the session handshake and its reuse, asserts that no `Authorization` header is sent under any environment, and verifies that arguments go upstream untouched and results come back untouched.

## License

MIT — see `LICENSE`. Copyright (c) 2026 Rene Turcios.

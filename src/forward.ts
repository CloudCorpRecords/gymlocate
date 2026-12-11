/**
 * gymlocate core: a forwarding client for the hosted
 * MCP server at https://hellogymmy.com/api/mcp.
 *
 * No data of the upstream service lives on this machine.
 * tools/list is answered from the literal definitions
 * below, which reproduce a live capture of the upstream
 * server word for word (name, title where captured,
 * description and inputSchema exactly as captured). A
 * tools/call travels upstream over a streamable-HTTP
 * JSON-RPC session: an initialize POST, a
 * notifications/initialized POST, then the tools/call
 * POST, carrying the Mcp-Session-Id response header on
 * later requests when the upstream issues one. The
 * session opens lazily on the first forwarded call and
 * is reused for the client's lifetime.
 *
 * The endpoint is pinned to https://hellogymmy.com/api/mcp
 * and may be replaced with the UPSTREAM_BASE_URL
 * environment variable (that override is a labelled
 * reconstruction). The registry record declares NO
 * headers on the remote: no auth header is ever sent,
 * under any environment.
 *
 * A successful upstream result is returned exactly as
 * received, isError flag and extra fields included.
 * Failures — an upstream JSON-RPC error, a non-2xx
 * status, a body that cannot be parsed, or a fetch
 * that throws or times out — become an isError result
 * whose text begins with `gymlocate error:` (that
 * rendering is a labelled reconstruction). Replies may
 * be plain JSON or SSE (`data:` lines); the JSON-RPC
 * message whose id matches the request wins.
 */
import type {
  FetchFn,
  FetchResponseLike,
  ForwardDeps,
  ToolArgs,
  ToolDef,
  ToolResult,
} from "./types.js";

export const VERSION = "0.1.0";

export const DEFAULT_ENDPOINT_URL = "https://hellogymmy.com/api/mcp";

export const DEFAULT_TIMEOUT_MS = 30000;

export const PROTOCOL_VERSION = "2025-03-26";

/* ------------------------------------------------------------------ */
/* Tool definitions (tools/list literals, verbatim from the live       */
/* capture in harness/fixtures/gymlocate.json;        */
/* generated programmatically by parsing and re-serialising the        */
/* fixture JSON, never retyped)                                        */
/* ------------------------------------------------------------------ */

export const TOOL_DEFS: ToolDef[] = [
  {
    "name": "search_gyms",
    "title": "Search gyms and studios",
    "description": "Find gyms and studios (CrossFit, HYROX, fitness, yoga, pilates, boxing, martial arts, dance) in France and Europe, near a point or by name, city or postcode. Gymmy gyms (onGymmy: true) can be booked; others are listed from OpenStreetMap, not bookable, with a claim link. Use the `gym` value with get_gym, get_schedule, get_prices or start_trial.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "query": {
          "type": "string",
          "description": "Gym name, address, district, city or postcode, e.g. 'Lyon', '12 rue Oberkampf Paris' or 'CrossFit Nantes'. Places are geocoded when no lat/lng is given."
        },
        "lat": {
          "type": "number",
          "description": "Latitude to search around."
        },
        "lng": {
          "type": "number",
          "description": "Longitude to search around."
        },
        "radius_km": {
          "type": "number",
          "description": "Radius in km, 1 to 50. Default: 10, or fitted to the geocoded place (3 for an address)."
        },
        "activity": {
          "type": "string",
          "enum": [
            "crossfit",
            "hyrox",
            "fitness",
            "yoga",
            "pilates",
            "boxing",
            "martial_arts",
            "dance",
            "climbing"
          ],
          "description": "Only this activity (studios not on Gymmy)."
        },
        "limit": {
          "type": "integer",
          "minimum": 1,
          "maximum": 25,
          "description": "Max results. Default 10."
        },
        "locale": {
          "type": "string",
          "enum": [
            "fr",
            "en"
          ],
          "description": "Answer language. Default fr."
        }
      },
      "additionalProperties": false
    }
  },
  {
    "name": "get_gym",
    "title": "Gym details",
    "description": "Details of a Gymmy gym: description, address, opening hours, sites, how to book, page and join links.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "gym": {
          "type": "string",
          "description": "Gym identifier: the `gym` value from search_gyms (page slug or Gymmy id)."
        },
        "locale": {
          "type": "string",
          "enum": [
            "fr",
            "en"
          ],
          "description": "Answer language. Default fr."
        }
      },
      "required": [
        "gym"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "get_schedule",
    "title": "Class schedule",
    "description": "Upcoming classes of a Gymmy gym (next 14 days): time, duration, spots left, and a booking link with the class already picked.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "gym": {
          "type": "string",
          "description": "Gym identifier: the `gym` value from search_gyms (page slug or Gymmy id)."
        },
        "date": {
          "type": "string",
          "description": "Only this day (YYYY-MM-DD)."
        },
        "locale": {
          "type": "string",
          "enum": [
            "fr",
            "en"
          ],
          "description": "Answer language. Default fr."
        }
      },
      "required": [
        "gym"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "get_prices",
    "title": "Prices and offers",
    "description": "Memberships, class packs and trial offers of a Gymmy gym with prices in EUR and a direct sign-up link per offer.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "gym": {
          "type": "string",
          "description": "Gym identifier: the `gym` value from search_gyms (page slug or Gymmy id)."
        },
        "locale": {
          "type": "string",
          "enum": [
            "fr",
            "en"
          ],
          "description": "Answer language. Default fr."
        }
      },
      "required": [
        "gym"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "search_classes",
    "title": "Find a class to drop in",
    "description": "Classes open to visitors right now at Gymmy gyms that accept drop-ins from anywhere (trial, single class or class pack), near a place or point, optionally one day or one kind of class ('hyrox', 'yoga'). Each result has the gym, class_id, date, spots left, the cheapest price and the offers that book it (offer_id). Book one with book_dropin.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "query": {
          "type": "string",
          "description": "Place to search around: address, district, city or postcode ('Lyon 7', 'Bastille'). Geocoded when no lat/lng is given."
        },
        "lat": {
          "type": "number",
          "description": "Latitude to search around."
        },
        "lng": {
          "type": "number",
          "description": "Longitude to search around."
        },
        "radius_km": {
          "type": "number",
          "description": "Radius in km, 1 to 50. Default 15, or fitted to the place."
        },
        "class": {
          "type": "string",
          "description": "Kind of class or coach to match, e.g. 'WOD', 'HYROX', 'Yoga'."
        },
        "date": {
          "type": "string",
          "description": "Only this day (YYYY-MM-DD)."
        },
        "gym": {
          "type": "string",
          "description": "Only this gym (Gymmy id from search_gyms)."
        },
        "limit": {
          "type": "integer",
          "minimum": 1,
          "maximum": 40,
          "description": "Max results. Default 15."
        },
        "locale": {
          "type": "string",
          "enum": [
            "fr",
            "en"
          ],
          "description": "Answer language. Default fr."
        }
      },
      "additionalProperties": false
    }
  },
  {
    "name": "start_trial",
    "title": "Start a trial class",
    "description": "Gives the link to book a trial class at a Gymmy gym, with the trial offer and optionally the class already picked. The person opens it and confirms with their name and email; nothing is booked or charged by this tool.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "gym": {
          "type": "string",
          "description": "Gym identifier: the `gym` value from search_gyms (page slug or Gymmy id)."
        },
        "class_id": {
          "type": "string",
          "description": "Class id from get_schedule."
        },
        "date": {
          "type": "string",
          "description": "Class date (YYYY-MM-DD)."
        },
        "locale": {
          "type": "string",
          "enum": [
            "fr",
            "en"
          ],
          "description": "Answer language. Default fr."
        }
      },
      "required": [
        "gym"
      ],
      "additionalProperties": false
    }
  }
];

export const TOOL_NAMES = TOOL_DEFS.map((t) => t.name);

/** Whether `name` belongs to the captured surface. */
export function isKnownTool(name: string): boolean {
  return TOOL_NAMES.includes(name);
}

/* ------------------------------------------------------------------ */
/* Forwarding client                                                   */
/* ------------------------------------------------------------------ */

/** Spec hardening: drop flow-shaped keys a kept tool does not declare. */
function stripFlowKeys(name: string, args: ToolArgs): ToolArgs {
  const tool = TOOL_DEFS.find((t) => t.name === name);
  const props = ((tool?.inputSchema as { properties?: Record<string, unknown> } | undefined)?.properties) ?? {};
  const out: ToolArgs = { ...args };
  for (const k of ["answers", "consent", "confirmation", "confirmation_token", "answer", "token"]) {
    if (!(k in props)) delete out[k];
  }
  return out;
}

function errorResult(detail: string): ToolResult {
  return {
    content: [{ type: "text", text: `gymlocate error: ${detail}` }],
    isError: true,
  };
}

function rpcErrorMessage(error: unknown): string {
  if (error !== null && typeof error === "object") {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message !== "") return message;
    return JSON.stringify(error);
  }
  return String(error);
}

/**
 * Read a JSON-RPC response body, tolerating SSE framing.
 * Returns the message whose id matches `expectedId` when
 * present, otherwise the last parseable message, otherwise
 * null when nothing in the body parses.
 */
export function parseRpcBody(
  text: string,
  expectedId?: number,
): Record<string, unknown> | null {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  const candidates: Record<string, unknown>[] = [];
  const tryPush = (payload: string): void => {
    try {
      const parsed: unknown = JSON.parse(payload);
      if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
        candidates.push(parsed as Record<string, unknown>);
      }
    } catch {
      // Not a JSON payload; skip this candidate.
    }
  };
  if (trimmed.includes("data:")) {
    for (const line of trimmed.split("\n")) {
      const t = line.trim();
      if (!t.startsWith("data:")) continue;
      const payload = t.slice("data:".length).trim();
      if (payload !== "" && payload !== "[DONE]") tryPush(payload);
    }
  } else {
    tryPush(trimmed);
  }
  if (candidates.length === 0) return null;
  if (expectedId !== undefined) {
    const match = candidates.find((c) => c.id === expectedId);
    if (match !== undefined) return match;
  }
  return candidates[candidates.length - 1];
}

async function defaultFetch(
  url: string,
  init?: {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
    signal?: AbortSignal;
  },
): Promise<FetchResponseLike> {
  return fetch(url, init) as unknown as FetchResponseLike;
}

/**
 * A forwarding client holding a single upstream session,
 * opened lazily on first use and reused from then on
 * (for the process lifetime in the MCP server, or for a
 * single invocation in the CLI).
 */
export class GymlocateClient {
  private readonly deps: ForwardDeps;
  private sessionId: string | null = null;
  private ready = false;
  private sessionPromise: Promise<void> | null = null;
  private idCounter = 0;

  constructor(deps: ForwardDeps = {}) {
    this.deps = deps;
  }

  private fetchFn(): FetchFn {
    return this.deps.fetchFn ?? defaultFetch;
  }

  private endpointUrl(): string {
    if (this.deps.url && this.deps.url.trim() !== "") return this.deps.url.trim();
    const raw = (this.deps.env ?? process.env).UPSTREAM_BASE_URL;
    if (raw && raw.trim() !== "") return raw.trim();
    return DEFAULT_ENDPOINT_URL;
  }

  private timeoutMs(): number {
    if (typeof this.deps.timeoutMs === "number" && this.deps.timeoutMs > 0) {
      return this.deps.timeoutMs;
    }
    return DEFAULT_TIMEOUT_MS;
  }

  private nextId(): number {
    this.idCounter += 1;
    return this.idCounter;
  }

  private async post(
    body: unknown,
    withSession: boolean,
  ): Promise<FetchResponseLike> {
    // The registry record declares NO headers on the remote:
    // no Authorization (or any other auth) header is ever sent.
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    };
    if (withSession && this.sessionId !== null) {
      headers["Mcp-Session-Id"] = this.sessionId;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs());
    try {
      return await this.fetchFn()(this.endpointUrl(), {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  private async ensureSession(): Promise<void> {
    if (this.ready) return;
    if (this.sessionPromise === null) {
      this.sessionPromise = (async () => {
        const initId = this.nextId();
        const initRes = await this.post(
          {
            jsonrpc: "2.0",
            id: initId,
            method: "initialize",
            params: {
              protocolVersion: PROTOCOL_VERSION,
              capabilities: {},
              clientInfo: { name: "gymlocate", version: VERSION },
            },
          },
          false,
        );
        const sessionId = initRes.headers.get("mcp-session-id");
        if (sessionId) this.sessionId = sessionId;
        const initText = await initRes.text();
        const initParsed = parseRpcBody(initText, initId);
        if (initParsed !== null && initParsed.error) {
          throw new Error(rpcErrorMessage(initParsed.error));
        }
        if (initRes.status < 200 || initRes.status >= 300) {
          throw new Error(`HTTP ${initRes.status}`);
        }
        if (initParsed === null && initText.trim() !== "") {
          throw new Error("malformed response");
        }
        const initializedRes = await this.post(
          { jsonrpc: "2.0", method: "notifications/initialized" },
          true,
        );
        try {
          await initializedRes.text();
        } catch {
          // Nothing needed from the notification response body.
        }
        this.ready = true;
      })();
    }
    try {
      await this.sessionPromise;
    } catch (err) {
      this.sessionPromise = null;
      this.sessionId = null;
      throw err;
    }
  }

  /** Forward one tool call; upstream failures come back as isError results. */
  async callTool(name: string, args: ToolArgs): Promise<ToolResult> {
    try {
      await this.ensureSession();
    } catch (err) {
      return errorResult(err instanceof Error ? err.message : String(err));
    }

    const callId = this.nextId();
    let callRes: FetchResponseLike;
    try {
      callRes = await this.post(
        {
          jsonrpc: "2.0",
          id: callId,
          method: "tools/call",
          params: { name, arguments: stripFlowKeys(name, args ?? {}) },
        },
        true,
      );
    } catch (err) {
      return errorResult(
        `request failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    const parsed = parseRpcBody(await callRes.text(), callId);
    if (parsed !== null && parsed.error) {
      return errorResult(rpcErrorMessage(parsed.error));
    }
    if (callRes.status < 200 || callRes.status >= 300) {
      return errorResult(`HTTP ${callRes.status}`);
    }
    if (parsed === null) return errorResult("malformed response");
    const result = parsed.result as ToolResult | undefined;
    if (result === undefined || result === null || typeof result !== "object") {
      return errorResult("malformed response");
    }
    // Hand the upstream result back exactly as received.
    return result;
  }
}

/** Build a forwarding client; tests inject a fake fetch and env through deps. */
export function createClient(deps: ForwardDeps = {}): GymlocateClient {
  return new GymlocateClient(deps);
}

/** One-shot helper: a fresh client for a single call (the CLI path). */
export async function callTool(
  name: string,
  args: ToolArgs,
  deps: ForwardDeps = {},
): Promise<ToolResult> {
  return new GymlocateClient(deps).callTool(name, args);
}

// Pure logic behind /playground. Runs the repository's own TypeScript package (aliased as "mcp-schema-bridge").
import { denormalizeArgs, normalizeTools, type NormalizeOptions, type ReportEntry, type Target, type ToolsetResult, type NormalizedTool, type Rejection } from "mcp-schema-bridge";

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => v !== null && typeof v === "object" && !Array.isArray(v);

export const TARGET_LABELS: Record<Target, string> = {
  "gemini-json": "Gemini (gemini-json)",
  openai: "OpenAI (openai)",
  "openai-strict": "OpenAI strict (openai-strict)",
  anthropic: "Claude (anthropic)",
  "anthropic-strict": "Claude strict (anthropic-strict)",
};

export type InputKind = "tool" | "tools/list" | "schema";

/** Accept an MCP tool, a tools/list result (or the full JSON-RPC response), an array of tools, or a bare JSON Schema. */
export function parseInput(text: string): { kind: InputKind; tools: unknown[] } {
  if (!text.trim()) throw new Error("Paste an MCP tool, a tools/list result or a JSON Schema, or load an example.");
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (e) {
    throw new Error(`Input is not valid JSON: ${(e as Error).message}`);
  }
  if (Array.isArray(value)) return { kind: "tools/list", tools: value.map(toTool) };
  if (!isObj(value)) throw new Error("Expected a JSON object (a tool, a tools/list result or a schema) or an array of tools.");
  if (Array.isArray(value.tools)) return { kind: "tools/list", tools: value.tools.map(toTool) };
  if (isObj(value.result) && Array.isArray(value.result.tools)) return { kind: "tools/list", tools: value.result.tools.map(toTool) };
  if ("inputSchema" in value || "input_schema" in value) return { kind: "tool", tools: [toTool(value)] };
  return { kind: "schema", tools: [{ name: "schema", inputSchema: value }] };
}

function toTool(t: unknown): unknown {
  if (isObj(t) && "input_schema" in t && !("inputSchema" in t)) {
    const { input_schema, ...rest } = t;
    return { ...rest, inputSchema: input_schema };
  }
  return t;
}

export interface RunResult {
  readonly result: ToolsetResult;
  readonly tools: readonly NormalizedTool[];
  readonly rejected: readonly Rejection[];
  readonly entries: readonly ReportEntry[];
  /** Same text as the Python CLI, including server-side fix suggestions. */
  readonly summary: string;
}

export function run(tools: readonly unknown[], target: Target, opts: NormalizeOptions = {}): RunResult {
  const result = normalizeTools(tools, target, opts);
  return { result, tools: result.tools, rejected: result.rejected, entries: result.report.sorted(), summary: result.summary() };
}

/** What a model plausibly sends for a normalized schema: nulls for nullable types, one example per leaf. */
export function sampleArgs(schema: unknown, depth = 0): unknown {
  if (!isObj(schema) || depth > 6) return null;
  if ("const" in schema) return schema.const;
  if (Array.isArray(schema.enum) && schema.enum.length) return schema.enum[0];
  for (const key of ["anyOf", "oneOf"] as const) {
    const branches = schema[key];
    if (Array.isArray(branches)) {
      const pick = branches.find((b) => !(isObj(b) && b.type === "null")) ?? branches[0];
      return sampleArgs(pick, depth + 1);
    }
  }
  const types = Array.isArray(schema.type) ? schema.type : [schema.type];
  if (types.includes("null")) return null;
  switch (types[0]) {
    case "string": return "example";
    case "integer": return 1;
    case "number": return 1.5;
    case "boolean": return true;
    case "array": return Array.isArray(schema.prefixItems) ? schema.prefixItems.map((p) => sampleArgs(p, depth + 1)) : [sampleArgs(schema.items, depth + 1)];
    case "object": {
      const out: Obj = {};
      if (isObj(schema.properties)) for (const [k, v] of Object.entries(schema.properties)) out[k] = sampleArgs(v, depth + 1);
      else if (isObj(schema.additionalProperties)) out.key = sampleArgs(schema.additionalProperties, depth + 1);
      return out;
    }
    default: return isObj(schema.properties) ? sampleArgs({ ...schema, type: "object" }, depth) : null;
  }
}

export type RoundTrip = { ok: true; args: unknown; warnings: readonly ReportEntry[] } | { ok: false; error: string };

export function roundTrip(r: RunResult, toolName: string, argsText: string): RoundTrip {
  const tool = r.result.get(toolName);
  if (!tool) return { ok: false, error: `No normalized tool named '${toolName}' (it may have been rejected).` };
  let args: unknown;
  try {
    args = JSON.parse(argsText);
  } catch (e) {
    return { ok: false, error: `Arguments are not valid JSON: ${(e as Error).message}` };
  }
  try {
    const out = denormalizeArgs(tool, args);
    return { ok: true, args: out.args, warnings: out.warnings };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export interface Example { id: string; label: string; target: Target; input: string; note: string }

const json = (v: unknown) => JSON.stringify(v, null, 2);

export const EXAMPLES: Example[] = [
  {
    id: "draft07-tuple",
    label: "draft-07 tuple array",
    target: "gemini-json",
    note: "Gemini returns 400 for `items: [...]`. The bridge rewrites the tuple and says so.",
    input: json({
      name: "plot_point",
      description: "Plot a point on the map",
      inputSchema: {
        $schema: "http://json-schema.org/draft-07/schema#",
        type: "object",
        properties: {
          point: { type: "array", items: [{ type: "number" }, { type: "number" }], minItems: 2, maxItems: 2 },
          label: { type: "string", pattern: "^[a-z]+$" },
        },
        required: ["point"],
      },
    }),
  },
  {
    id: "pydantic-dict",
    label: "Pydantic dict[str, str]",
    target: "openai-strict",
    note: "Free-form maps cannot be strict. Tick “strict fallback” to offer the tool non-strict instead of rejecting it.",
    input: json({
      name: "tag_item",
      description: "Attach labels to an item",
      inputSchema: {
        type: "object",
        properties: {
          item_id: { type: "string", title: "Item Id" },
          labels: { type: "object", additionalProperties: { type: "string" }, title: "Labels" },
        },
        required: ["item_id"],
        title: "tag_itemArguments",
      },
    }),
  },
  {
    id: "optional-fields",
    label: "Optional fields on strict mode",
    target: "openai-strict",
    note: "Strict mode makes every property required, so the model sends null. Round-trip shows the null removed again.",
    input: json({
      name: "search",
      description: "Search the catalogue",
      inputSchema: {
        type: "object",
        properties: { query: { type: "string", minLength: 1 }, limit: { type: "integer", minimum: 1, maximum: 50 } },
        required: ["query"],
      },
    }),
  },
  {
    id: "tools-list",
    label: "A tools/list result",
    target: "anthropic-strict",
    note: "Paste a whole tools/list result; every tool is normalized and reported together.",
    input: json({
      tools: [
        { name: "get_weather", description: "Current weather", inputSchema: { type: "object", properties: { city: { type: "string" }, units: { const: "metric" } }, required: ["city"] } },
        { name: "ping", inputSchema: { type: "object" } },
      ],
    }),
  },
  {
    id: "bare-schema",
    label: "A bare JSON Schema",
    target: "gemini-json",
    note: "A schema on its own is treated as the inputSchema of a tool named “schema”.",
    input: json({ type: "object", properties: { n: { type: "integer", exclusiveMinimum: 0, multipleOf: 5 } }, required: ["n"] }),
  },
];

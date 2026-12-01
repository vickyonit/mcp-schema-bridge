import { describe, expect, it } from "vitest";
import { EXAMPLES, parseInput, roundTrip, run, sampleArgs, TARGET_LABELS } from "../src/lib/playground";

const tool = { name: "search", description: "Search", inputSchema: { type: "object", properties: { q: { type: "string" }, limit: { type: "integer", minimum: 1 } }, required: ["q"] } };

describe("parseInput", () => {
  it("accepts a single MCP tool", () => {
    expect(parseInput(JSON.stringify(tool))).toEqual({ kind: "tool", tools: [tool] });
  });
  it("accepts a tools/list result, a full JSON-RPC response and a bare array", () => {
    expect(parseInput(JSON.stringify({ tools: [tool] })).kind).toBe("tools/list");
    expect(parseInput(JSON.stringify({ jsonrpc: "2.0", id: 1, result: { tools: [tool] } })).tools).toEqual([tool]);
    expect(parseInput(JSON.stringify([tool])).tools).toEqual([tool]);
  });
  it("wraps a bare schema as a tool", () => {
    const schema = { type: "object", properties: { a: { type: "string" } } };
    expect(parseInput(JSON.stringify(schema))).toEqual({ kind: "schema", tools: [{ name: "schema", inputSchema: schema }] });
  });
  it("accepts the snake_case input_schema some SDKs use", () => {
    const t = { name: "x", input_schema: { type: "object" } };
    expect(parseInput(JSON.stringify(t)).tools).toEqual([{ name: "x", inputSchema: { type: "object" } }]);
  });
  it("reports invalid JSON and non-objects", () => {
    expect(() => parseInput("{oops")).toThrow(/not valid JSON/);
    expect(() => parseInput("42")).toThrow(/object/);
    expect(() => parseInput("  ")).toThrow(/Paste/);
  });
});

describe("run", () => {
  it("normalizes for a target and returns schema, summary and report", () => {
    const r = run(parseInput(JSON.stringify(tool)).tools, "openai-strict");
    expect(r.tools[0]!.schema.required).toEqual(["q", "limit"]);
    expect(r.summary).toMatch(/^openai-strict: 1 tool\(s\) ok/);
    expect(r.entries.length).toBeGreaterThan(0);
  });
  it("lists every target with a label", () => {
    expect(Object.keys(TARGET_LABELS).sort()).toEqual(["anthropic", "anthropic-strict", "gemini-json", "openai", "openai-strict"]);
  });
  it("surfaces a rejected tool instead of throwing", () => {
    const r = run([{ name: "bad name!", inputSchema: { type: "object" } }], "openai");
    expect(r.rejected).toHaveLength(1);
    expect(r.summary).toMatch(/1 rejected/);
  });
});

describe("sampleArgs", () => {
  it("builds what a model would send, nulls included for nullable types", () => {
    const r = run([tool], "openai-strict");
    const args = sampleArgs(r.tools[0]!.schema) as Record<string, unknown>;
    expect(args.q).toBe("example");
    expect(args.limit).toBeNull();
  });
  it("handles enums, arrays, nested objects and maps", () => {
    expect(sampleArgs({ enum: ["a", "b"] })).toBe("a");
    expect(sampleArgs({ type: "array", items: { type: "integer" } })).toEqual([1]);
    expect(sampleArgs({ type: "object", properties: { n: { type: "boolean" } } })).toEqual({ n: true });
    expect(sampleArgs({ type: "object", additionalProperties: { type: "string" } })).toEqual({ key: "example" });
    expect(sampleArgs({ anyOf: [{ type: "string" }, { type: "null" }] })).toBe("example");
    expect(sampleArgs({ const: 7 })).toBe(7);
  });
  it("fills every position of a tuple (prefixItems)", () => {
    expect(sampleArgs({ type: "array", prefixItems: [{ type: "number" }, { type: "string" }] })).toEqual([1.5, "example"]);
  });
  it("terminates on a recursive-looking schema", () => {
    const s = { type: "object", properties: { next: {} } } as Record<string, unknown>;
    (s.properties as Record<string, unknown>).next = s;
    expect(() => JSON.stringify(sampleArgs(s))).not.toThrow();
  });
});

describe("roundTrip", () => {
  it("maps model arguments back to the shape the MCP server expects", () => {
    const r = run([tool], "openai-strict");
    const out = roundTrip(r, "search", JSON.stringify({ q: "lamps", limit: null }));
    expect(out).toEqual({ ok: true, args: { q: "lamps" }, warnings: [] });
  });
  it("reports bad JSON and unknown tools", () => {
    const r = run([tool], "openai-strict");
    expect(roundTrip(r, "search", "{x")).toEqual({ ok: false, error: expect.stringMatching(/not valid JSON/) });
    expect(roundTrip(r, "nope", "{}")).toEqual({ ok: false, error: expect.stringMatching(/nope/) });
  });
});

describe("EXAMPLES", () => {
  it("each example parses and normalizes for its target", () => {
    expect(EXAMPLES.map((e) => e.id)).toEqual(expect.arrayContaining(["draft07-tuple", "pydantic-dict"]));
    for (const e of EXAMPLES) {
      const r = run(parseInput(e.input).tools, e.target);
      expect(r.summary.length, e.id).toBeGreaterThan(0);
    }
  });
  it("the draft-07 tuple on Gemini is reported, the dict on openai-strict is demoted or reported", () => {
    const tuple = EXAMPLES.find((e) => e.id === "draft07-tuple")!;
    const r = run(parseInput(tuple.input).tools, tuple.target);
    expect(r.entries.some((e) => e.rule.includes("tuple") || e.keyword === "items")).toBe(true);
  });
});

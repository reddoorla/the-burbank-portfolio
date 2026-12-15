import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Live's two dead 2023 prototypes, /tower-01 and /tower-02, are retired with a
// permanent redirect to the home page (the native brief's decision; no live
// page links to either). Netlify serves the rule from netlify.toml, so the test
// reads the [[redirects]] tables there. The deploy-preview smoke run
// (tests/smoke/site-routes.spec.ts) checks the same over HTTP.
const toml = readFileSync(join(process.cwd(), "netlify.toml"), "utf8");

type Rule = { from?: string; to?: string; status?: number; force?: boolean };
const rules: Rule[] = toml
  .split(/^\[\[redirects\]\]\s*$/m)
  .slice(1)
  .map((block) => {
    const rule: Rule = {};
    for (const line of block.split("\n")) {
      const m = line.match(/^\s*(from|to|status|force)\s*=\s*(.+?)\s*$/);
      if (!m) continue;
      if (m[1] === "status") rule.status = Number(m[2]);
      else if (m[1] === "force") rule.force = m[2] === "true";
      else rule[m[1] as "from" | "to"] = m[2].replace(/^"|"$/g, "");
    }
    return rule;
  });

describe("netlify.toml redirects", () => {
  it.each(["/tower-01", "/tower-02"])("sends %s to / with a forced 301", (from) => {
    expect(rules.find((rule) => rule.from === from)).toEqual({
      from,
      to: "/",
      status: 301,
      force: true,
    });
  });

  it("redirects nothing else", () => {
    expect(rules.map((rule) => rule.from).sort()).toEqual(["/tower-01", "/tower-02"]);
  });
});

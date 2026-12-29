// Checks the exact request we send to Claude's API, using a pretend server on this computer.
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, it } from "vitest";
import { POST } from "@/app/api/recommend/route";

let server: Server; const seen: any[] = [];
beforeAll(async () => {
  server = createServer((req, res) => {
    let raw = ""; req.on("data", (d) => (raw += d)); req.on("end", () => {
      const body = JSON.parse(raw); seen.push({ url: req.url, key: req.headers["x-api-key"], body });
      const input = JSON.parse(body.messages[0].content);
      const out = input.shortlist
        ? { picks: input.shortlist.slice(0, 3).map((c: any) => ({ id: c.id, reason: `Your net is ${c.yearly_net} a year.` })) }
        : { spend: [{ category: "rideshare", monthly: 150, mode: "add" }], airline: null, brands: [], goals: [], maxFee: null, unsupported: null };
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ id: "msg_1", type: "message", role: "assistant", model: body.model, stop_reason: "end_turn", stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: "text", text: JSON.stringify(out) }] }));
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  process.env.ANTHROPIC_API_KEY = "test-key";
});
afterAll(() => { server.close(); });

const post = (body: string, ip = "1.1.1.1") => POST(new Request("http://x/api/recommend", { method: "POST", body, headers: { "x-forwarded-for": ip } }));
const answers = { credit: "740", income: "50", fee: "0", spend: { dining: 400 }, goals: [], airline: null, notes: ["I spend 150 on Uber"] };

it("reads the note, picks with Haiku 5.5 and returns 3 checked cards", async () => {
  const res = await post(JSON.stringify(answers)); const r = await res.json();
  expect(res.status).toBe(200); expect(r.pickedBy).toBe("claude"); expect(r.picks).toHaveLength(3);
  expect(r.understood).toEqual(["Rideshare: $150 a month added"]); expect(r.problems).toBeUndefined();
  expect(seen).toHaveLength(2);
  for (const s of seen) { expect(s.url).toBe("/v1/messages"); expect(s.body.model).toBe("claude-haiku-5-5"); expect(s.body.output_config.format.type).toBe("json_schema"); }
});
it("rejects bad answers", async () => { expect((await post("{}", "2.2.2.2")).status).toBe(400); expect((await post("not json", "2.2.2.2")).status).toBe(400); expect((await post("x".repeat(6000), "2.2.2.2")).status).toBe(413); });
it("limits repeat requests", async () => { let last = 0; for (let i = 0; i < 11; i++) last = (await post("{}", "3.3.3.3")).status; expect(last).toBe(429); });

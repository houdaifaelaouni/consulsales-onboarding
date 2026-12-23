import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.fn();
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ rpc }) }));
import { POST } from "./route";

const send = (body: string, secret?: string) => POST(new Request("http://x/api/leads", { method: "POST", body, headers: secret ? { "x-leads-secret": secret } : {} }));
beforeEach(() => { rpc.mockReset().mockResolvedValue({ error: null }); process.env.LEADS_INGEST_SECRET = "right"; });

describe("POST /api/leads", () => {
  it("refuses a missing or wrong secret, and everything while no secret is set", async () => {
    expect((await send("{}")).status).toBe(401);
    expect((await send("{}", "wrong")).status).toBe(401);
    process.env.LEADS_INGEST_SECRET = "";
    expect((await send("{}", "")).status).toBe(401);
    expect(rpc).not.toHaveBeenCalled();
  });
  it("refuses junk and oversized bodies", async () => {
    expect((await send("not json", "right")).status).toBe(400);
    expect((await send("x".repeat(50_001), "right")).status).toBe(413);
  });
  it("stores a lead and logs only a code when that fails", async () => {
    expect((await send('{"email":"a@example.com"}', "right")).status).toBe(200);
    expect(rpc).toHaveBeenCalledWith("lead_ingest", { p: [expect.objectContaining({ email: "a@example.com" })] });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    rpc.mockResolvedValue({ error: { code: "23505", message: "a@example.com" } });
    expect((await send('{"email":"a@example.com"}', "right")).status).toBe(500);
    expect(JSON.stringify(log.mock.calls)).not.toContain("example.com");
  });
});

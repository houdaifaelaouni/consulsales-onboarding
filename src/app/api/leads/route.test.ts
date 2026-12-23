// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ rpc }) }));
const post = (body: string, secret?: string) => POST(new Request("https://x.test/api/leads", { method: "POST", body, headers: secret ? { "x-leads-secret": secret } : {} }));

describe("POST /api/leads", () => {
  beforeEach(() => { vi.stubEnv("LEADS_INGEST_SECRET", "s3cret"); rpc.mockReset().mockResolvedValue({ error: null }); });
  it("needs the shared secret, and accepts nothing when none is set", async () => {
    expect((await post("{}")).status).toBe(401);
    expect((await post("{}", "wrong!")).status).toBe(401);
    vi.stubEnv("LEADS_INGEST_SECRET", "");
    expect((await post("{}", "s3cret")).status).toBe(401);
    expect(rpc).not.toHaveBeenCalled();
  });
  it("saves a lead", async () => {
    expect((await post(JSON.stringify({ type: "guide", firstName: "Ana", email: "ana@x.com" }), "s3cret")).status).toBe(200);
    expect(rpc).toHaveBeenCalledWith("crm_ingest", { p_leads: [expect.objectContaining({ email: "ana@x.com", source: "website" })] });
  });
  it("refuses bad input and reports a failed save", async () => {
    expect((await post("{", "s3cret")).status).toBe(400);
    expect((await post('{"email":"x"}', "s3cret")).status).toBe(400);
    rpc.mockResolvedValue({ error: { message: "ana@x.com" } });
    const r = await post('{"email":"ana@x.com"}', "s3cret");
    expect(r.status).toBe(500);
    expect(await r.text()).not.toContain("ana@x.com");
  });
});

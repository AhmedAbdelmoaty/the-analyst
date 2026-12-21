import { describe, expect, test } from "bun:test";
import { batchRequest, parseBatch, parseServiceAccount, pemToDer, signedAssertion, validProperty, validRange } from "../supabase/functions/admin-traffic/ga";
import { channelLabel, deviceLabel, labelled, sourceLabel, trafficCountry } from "../src/features/admin/traffic";
import { readFileSync } from "node:fs";

const NOW = Date.parse("2026-12-21T12:00:00Z");

describe("admin-traffic input checks", () => {
  test("accepts a normal range and rejects bad ones", () => {
    expect(validRange("2026-11-22", "2026-12-21", NOW)).toEqual({ from: "2026-11-22", to: "2026-12-21" });
    for (const [a, b] of [["2026-12-21", "2026-11-22"], ["2026-1-1", "2026-12-21"], ["2023-01-01", "2023-02-01"], ["2025-01-01", "2026-12-21"], ["2027-03-01", "2027-03-02"], [1, "x"]])
      expect(() => validRange(a, b, NOW)).toThrow("invalid_range");
  });
  test("missing or malformed secrets mean not configured", () => {
    expect(() => parseServiceAccount(undefined)).toThrow("not_configured");
    expect(() => parseServiceAccount("{")).toThrow("not_configured");
    expect(() => parseServiceAccount(JSON.stringify({ client_email: "a@b" }))).toThrow("not_configured");
    expect(() => validProperty("G-EW9CQFJH95")).toThrow("not_configured");
    expect(validProperty(" 558433703 ")).toBe("558433703");
  });
});

describe("admin-traffic GA4 calls", () => {
  test("signs a verifiable read-only assertion", async () => {
    const pair = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
    const der = new Uint8Array(await crypto.subtle.exportKey("pkcs8", pair.privateKey));
    const pem = `-----BEGIN PRIVATE KEY-----\n${btoa(String.fromCharCode(...der)).match(/.{1,64}/g)!.join("\n")}\n-----END PRIVATE KEY-----\n`;
    expect(pemToDer(pem)).toEqual(der);
    const jwt = await signedAssertion({ client_email: "reader@example.iam.gserviceaccount.com", private_key: pem }, 1_000);
    const [h, c, sig] = jwt.split(".");
    const dec = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (x) => x.charCodeAt(0));
    expect(await crypto.subtle.verify("RSASSA-PKCS1-v1_5", pair.publicKey, dec(sig), new TextEncoder().encode(`${h}.${c}`))).toBe(true);
    const claims = JSON.parse(new TextDecoder().decode(dec(c)));
    expect(claims).toMatchObject({ iss: "reader@example.iam.gserviceaccount.com", scope: "https://www.googleapis.com/auth/analytics.readonly", iat: 1000, exp: 4600 });
  });
  test("asks for four ranked reports and parses them", () => {
    const req = batchRequest({ from: "2026-12-01", to: "2026-12-21" });
    expect(req.requests.map((r) => r.dimensions[0].name)).toEqual(["sessionDefaultChannelGroup", "sessionSource", "deviceCategory", "countryId"]);
    const r = (rows: [string, string][], total?: string) => ({ rows: rows.map(([d, m]) => ({ dimensionValues: [{ value: d }], metricValues: [{ value: m }] })), totals: total ? [{ metricValues: [{ value: total }] }] : undefined });
    const out = parseBatch({ reports: [r([["Direct", "10"], ["Referral", "0"]], "12"), r([["google", "4"]]), r([["mobile", "9"]]), r([["EG", "11"]])] });
    expect(out).toEqual({ total: 12, channels: [{ name: "Direct", sessions: 10 }], sources: [{ name: "google", sessions: 4 }], devices: [{ name: "mobile", sessions: 9 }], countries: [{ name: "EG", sessions: 11 }] });
    expect(parseBatch({})).toEqual({ total: 0, channels: [], sources: [], devices: [], countries: [] });
  });
  test("function checks the admin role and keeps the key server-side", () => {
    const src = readFileSync("supabase/functions/admin-traffic/index.ts", "utf8");
    expect(src).toContain('rpc("has_role", { _user_id: auth.user.id, _role: "admin" })');
    expect(src).toContain('Deno.env.get("GA4_SERVICE_ACCOUNT_JSON")');
    expect(readFileSync("src/features/admin/traffic.ts", "utf8")).not.toMatch(/VITE_|private_key/);
  });
});

describe("traffic labels", () => {
  test("translates and merges", () => {
    expect(channelLabel("Organic Social")).toBe("التواصل الاجتماعي");
    expect(deviceLabel("mobile")).toBe("الجوال");
    expect(trafficCountry("(not set)")).toBe("غير محدد");
    expect(labelled([{ name: "m.facebook.com", sessions: 5 }, { name: "l.facebook.com", sessions: 3 }, { name: "google", sessions: 6 }], sourceLabel))
      .toEqual([{ name: "فيسبوك", sessions: 8 }, { name: "جوجل", sessions: 6 }]);
  });
});

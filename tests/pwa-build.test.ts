import { describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..");

describe("PWA service worker build and configuration", () => {
  test("vite.config.ts targets dist without root swDest and configures offline shell", () => {
    const config = readFileSync(join(ROOT, "vite.config.ts"), "utf8");
    const main = readFileSync(join(ROOT, "src/main.tsx"), "utf8");
    const worker = readFileSync(join(ROOT, "src/lib/registerAppWorker.ts"), "utf8");

    expect(config).not.toMatch(/\bswDest\s*:/);
    // Pages are network-first so a publish shows on the next open; the last copy serves offline.
    expect(config).toContain("request.mode === 'navigate'");
    expect(config).toContain("handler: 'NetworkFirst'");
    expect(config).toContain("navigateFallback: null");
    expect(config).toContain("skipWaiting: true");
    expect(main).toContain("registerAppWorker()");
    expect(worker).toContain("registerSW(");

    const rootWorkbox = readdirSync(ROOT).filter((name) => name === "sw.js" || /^workbox-[^/]+\.js$/.test(name));
    expect(rootWorkbox).toEqual([]);
  });

  test(
    "production build outputs sw.js and workbox runtime inside outDir without dirtying repo root",
    () => {
      const outDir = mkdtempSync(join(tmpdir(), "analyst-pwa-"));
      try {
        const viteBin = join(ROOT, "node_modules", "vite", "bin", "vite.js");
        const result = spawnSync("node", [viteBin, "build", "--outDir", outDir], {
          cwd: ROOT,
          encoding: "utf8",
          env: {
            ...process.env,
            VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL || "https://local-test-placeholder.supabase.co",
            VITE_SUPABASE_PUBLISHABLE_KEY: process.env.VITE_SUPABASE_PUBLISHABLE_KEY || "local-test-placeholder",
            VITE_SUPABASE_PROJECT_ID: process.env.VITE_SUPABASE_PROJECT_ID || "local-test-placeholder",
          },
        });
        expect(result.status).toBe(0);

        const swPath = join(outDir, "sw.js");
        expect(existsSync(swPath)).toBe(true);

        const workboxFiles = readdirSync(outDir).filter((name) => /^workbox-[^/]+\.js$/.test(name));
        expect(workboxFiles.length).toBe(1);

        const swSource = readFileSync(swPath, "utf8");
        expect(swSource).toContain("NetworkFirst");
        expect(swSource).toContain("analyst-pages");
        expect(swSource).not.toContain("NavigationRoute");

        const rootWorkbox = readdirSync(ROOT).filter((name) => name === "sw.js" || /^workbox-[^/]+\.js$/.test(name));
        expect(rootWorkbox).toEqual([]);
      } finally {
        rmSync(outDir, { recursive: true, force: true });
      }
    },
    60_000,
  );
});

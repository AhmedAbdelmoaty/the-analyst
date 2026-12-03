import { describe, expect, test } from "bun:test";
import ExcelJS from "exceljs";
import { buildEventExportBuffer, sanitizeExcelCell, type EventExportHist, type EventExportRow } from "../src/features/event/eventExport";

describe("AdminEventArena Excel export formula sanitization", () => {
  test("neutralizes dangerous formula prefixes including leading whitespace, tabs, and CR", () => {
    const dangerous = [
      "=SUM(A1:A2)",
      "+1+1",
      "-2+3",
      "@SUM(1,2)",
      "\t=1+1",
      "\r=cmd|' /C calc'!A0",
      " =SUM(A1:A2)",
      "   +cmd",
      "  -100",
      "\tHello",
      "\rWorld",
    ];
    for (const payload of dangerous) {
      expect(sanitizeExcelCell(payload)).toBe(`'${payload}`);
    }
  });

  test("preserves normal text, Arabic text, numbers, booleans, and empty/null values", () => {
    expect(sanitizeExcelCell("سارة محمد")).toBe("سارة محمد");
    expect(sanitizeExcelCell("Normal Company LLC")).toBe("Normal Company LLC");
    expect(sanitizeExcelCell("user@example.com")).toBe("user@example.com");
    expect(sanitizeExcelCell("")).toBe("");
    expect(sanitizeExcelCell(42)).toBe(42);
    expect(sanitizeExcelCell(0)).toBe(0);
    expect(sanitizeExcelCell(true)).toBe(true);
    expect(sanitizeExcelCell(null)).toBe("");
    expect(sanitizeExcelCell(undefined)).toBe("");
  });

  test("generated workbook neutralizes formula cells across both worksheets while preserving numeric ranks and Arabic names", async () => {
    const rows: EventExportRow[] = [
      {
        rank: 1,
        full_name: "=cmd|' /C calc'!A0",
        phone: "+201001234567",
        email: " =HYPERLINK(\"https://evil.invalid\",\"click\")",
        company_name: "\t=1+1",
        department: "@BAD",
        lead_status: "individual",
        correct: true,
        duration_seconds: 95,
        finished_at: "2026-11-25T16:02:00Z",
        challenge_started_at: "2026-11-25T16:00:00Z",
      },
      {
        rank: null,
        full_name: "أحمد عبد الرحمن",
        phone: null,
        email: "ahmed@example.com",
        company_name: "شركة النيل",
        department: "human_resources",
        lead_status: null,
        correct: false,
        duration_seconds: null,
        finished_at: null,
        challenge_started_at: "2026-11-25T16:00:00Z",
      },
    ];
    const hist: EventExportHist[] = [
      {
        challenge_started_at: "2026-11-25T16:00:00Z",
        rank: 1,
        full_name: "-2+5",
        phone: "+201112223334",
        email: "\r=2+2",
        company_name: " +SUM(A1:A5)",
        department: "ld_training",
        duration_seconds: 88,
        finished_at: "2026-11-25T16:01:28Z",
      },
    ];

    const buf = await buildEventExportBuffer(rows, hist);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf);

    const ws = wb.getWorksheet("HR Cafe")!;
    expect(ws).toBeDefined();
    expect(ws.getRow(2).getCell(2).value).toBe(1);
    expect(ws.getRow(2).getCell(3).value).toBe("'=cmd|' /C calc'!A0");
    expect(ws.getRow(2).getCell(4).value).toBe("'+201001234567");
    expect(ws.getRow(2).getCell(5).value).toBe("' =HYPERLINK(\"https://evil.invalid\",\"click\")");
    expect(ws.getRow(2).getCell(6).value).toBe("'\t=1+1");
    expect(ws.getRow(2).getCell(7).value).toBe("'@BAD");

    expect(ws.getRow(3).getCell(2).value).toBe("'-");
    expect(ws.getRow(3).getCell(3).value).toBe("أحمد عبد الرحمن");
    expect(ws.getRow(3).getCell(5).value).toBe("ahmed@example.com");
    expect(ws.getRow(3).getCell(6).value).toBe("شركة النيل");
    expect(ws.getRow(3).getCell(7).value).toBe("HR People");

    const hs = wb.getWorksheet("ترتيب الجولات")!;
    expect(hs).toBeDefined();
    expect(hs.getRow(2).getCell(2).value).toBe(1);
    expect(hs.getRow(2).getCell(3).value).toBe("'-2+5");
    expect(hs.getRow(2).getCell(4).value).toBe("'+201112223334");
    expect(hs.getRow(2).getCell(5).value).toBe("'\n=2+2");
    expect(hs.getRow(2).getCell(6).value).toBe("' +SUM(A1:A5)");
    expect(hs.getRow(2).getCell(7).value).toBe("L&D");
  });
});

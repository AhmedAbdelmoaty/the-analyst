import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { REGISTRATION_DEPARTMENTS, departmentLabel, validRegistrationEmail } from "../src/features/profile/registration";

test("sign-up offers the eleven approved departments with Others last", () => {
  expect(REGISTRATION_DEPARTMENTS.map(([id]) => id)).toEqual(["human_resources", "ld_training", "sales", "marketing", "finance", "operations", "it_data_bi", "customer_service", "supply_chain_procurement", "project_management", "other"]);
});
test("phone-auth accepts exactly the same department ids", () => {
  const fn = readFileSync("supabase/functions/phone-auth/index.ts", "utf8");
  const ids = REGISTRATION_DEPARTMENTS.map(([id]) => `"${id}"`).join(", ");
  expect(fn).toContain(`const DEPARTMENTS = [${ids}] as const;`);
});
test("legacy and Others departments get readable labels", () => {
  expect(departmentLabel("human_resources")).toBe("HR & People");
  expect(departmentLabel("other", "Quality")).toBe("Others: Quality");
  expect(departmentLabel("accounting")).toBe("accounting");
});
test("registration requires a valid email", () => {
  expect(validRegistrationEmail("ahmed@example.com")).toBe(true);
  expect(validRegistrationEmail("")).toBe(false);
  expect(validRegistrationEmail("ahmed@")).toBe(false);
});

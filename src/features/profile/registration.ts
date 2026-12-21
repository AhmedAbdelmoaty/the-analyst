/** Sign-up departments, in display order. IDs are stored in profiles.department and must match phone-auth. */
export const REGISTRATION_DEPARTMENTS = [
  ["human_resources", "HR & People"],
  ["ld_training", "L&D / Training"],
  ["sales", "Sales"],
  ["marketing", "Marketing"],
  ["finance", "Finance & Accounting"],
  ["operations", "Operations"],
  ["it_data_bi", "IT / Data / BI"],
  ["customer_service", "Customer Service"],
  ["supply_chain_procurement", "Supply Chain & Procurement"],
  ["project_management", "Project Management"],
  ["other", "Others"],
] as const;
export type RegistrationDepartment = typeof REGISTRATION_DEPARTMENTS[number][0];
export const DEPARTMENT_OTHER_MAX = 80;

const LABELS: Record<string, string> = Object.fromEntries(REGISTRATION_DEPARTMENTS);
/** Display label for any stored department, including legacy values from older sign-up forms. */
export function departmentLabel(id: string | null | undefined, other?: string | null) {
  if (!id) return "—";
  if (id === "other") return other?.trim() ? `Others: ${other.trim()}` : "Others";
  return LABELS[id] ?? id;
}

export const validRegistrationEmail = (email: string) => email.trim().length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

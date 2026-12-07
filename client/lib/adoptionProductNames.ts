export const PRODUCT_NAMES: Record<string, string> = {
  CRM: "CRM",
  OMS: "OMS",
  SCRIPT_AUTOMATION: "Script Automation",
  LMS: "LMS",
  RECRUITMENT_CRM: "Recruitment CRM",
  HRMS: "HRMS",
  IMS: "IMS",
  CUSTOM: "Custom Tools",
};

export function requestedProductList(tools: string[]): string[] {
  return (tools ?? []).map((tool) => PRODUCT_NAMES[tool] ?? tool.replaceAll("_", " ")).filter(Boolean);
}

export function requestedProductNames(tools: string[]) {
  return requestedProductList(tools).join(", ") || "—";
}

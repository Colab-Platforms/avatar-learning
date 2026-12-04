import { BASE } from "../nav";

const EMAIL_AUTOMATION_PATH = `${BASE}/email-automation`;
export const EMAIL_ACTIVITY_PATH = `${EMAIL_AUTOMATION_PATH}/activity`;

export const EMAIL_TABS = [
  { id: "overview", label: "Overview", href: EMAIL_AUTOMATION_PATH },
  { id: "templates", label: "Email Templates", href: `${EMAIL_AUTOMATION_PATH}/templates` },
  { id: "automations", label: "Automations", href: `${EMAIL_AUTOMATION_PATH}/automations` },
  { id: "scheduled", label: "Scheduled Emails", href: `${EMAIL_AUTOMATION_PATH}/scheduled` },
  { id: "activity", label: "Email Activity", href: EMAIL_ACTIVITY_PATH },
] as const;

export type EmailTabId = (typeof EMAIL_TABS)[number]["id"];

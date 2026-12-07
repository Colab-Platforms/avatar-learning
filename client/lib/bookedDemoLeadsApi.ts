import apiClient from "./apiClient";

export interface BookedDemoLead {
  id: string;
  name: string;
  email: string;
  company: string | null;
  phone: string | null;
  role: string;
  companySize: string;
  tools: string[];
  customRequirement: string | null;
  message: string | null;
  status: string;
  scheduledAt: string | null;
  createdAt: string;
}

export async function fetchBookedDemoLeads(cursor: string | null): Promise<{ items: BookedDemoLead[]; nextCursor: string | null }> {
  const { data } = await apiClient.get("/business-admin/leads/booked-demo", { params: { cursor } });
  return data.data;
}

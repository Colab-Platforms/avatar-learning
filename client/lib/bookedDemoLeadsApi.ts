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

export async function fetchBookedDemoLeads(page: number, signal?: AbortSignal): Promise<{
  data: BookedDemoLead[];
  currentPage: number;
  pageSize: number;
  totalRecords: number;
}> {
  const { data } = await apiClient.get("/business-admin/leads/booked-demo", { params: { page }, signal });
  return data.data;
}

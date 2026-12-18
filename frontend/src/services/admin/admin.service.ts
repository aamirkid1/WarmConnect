import { apiRequest } from "@/lib/api";

// --------------------------------------------------
// ADMIN OVERVIEW
// --------------------------------------------------

export interface AdminOverview {
  total_reports: number;
  pending_reports: number;
  approved_reports: number;
  resolved_reports: number;
  high_urgency_reports: number;
  total_shelter_requests: number;
  total_users: number;
  total_collection_centres: number;
}

export interface AdminOverviewResponse {
  success: boolean;
  message: string;
  overview: AdminOverview;
}

// --------------------------------------------------
// ASSISTANCE REPORTS
// --------------------------------------------------

export interface AdminAssistanceReport {
  report_id: string;
  reporter_id: string;
  category: string;
  description: string;
  location: string;
  urgency: string;
  contact_name: string;
  contact_phone: string;
  created_at: string;
  status: string;
  status_updated_at?: string;
  status_updated_by?: string;
}

export interface AdminReportsResponse {
  success: boolean;
  message: string;
  total: number;
  reports: AdminAssistanceReport[];
}

export interface UpdateReportStatusResponse {
  success: boolean;
  message: string;
  report: AdminAssistanceReport;
}

// --------------------------------------------------
// USERS
// --------------------------------------------------

export interface AdminUser {
  user_id: string;
  name: string;
  email: string;
  role: string;
  is_active?: boolean;
  created_at?: string;
}

export interface AdminUsersResponse {
  success: boolean;
  message: string;
  total: number;
  users: AdminUser[];
}

// --------------------------------------------------
// SHELTER REQUESTS
// --------------------------------------------------

export interface AdminShelterRequest {
  request_id?: string;
  id?: string;
  shelter_id?: string;
  shelter_name?: string;
  user_id?: string;
  name?: string;
  item_name?: string;
  item?: string;
  category?: string;
  requested_item?: string;
  quantity?: number | string;
  requested_quantity?: number | string;
  count?: number | string;
  urgency?: string;
  priority?: string;
  status?: string;
  request_status?: string;
  created_at?: string;
  submitted_at?: string;
  [key: string]: unknown;
}

export interface AdminShelterRequestsResponse {
  success: boolean;
  message: string;
  total: number;
  requests: AdminShelterRequest[];
}

// --------------------------------------------------
// API FUNCTIONS
// --------------------------------------------------

export async function getAdminOverview(): Promise<AdminOverviewResponse> {
  return apiRequest<AdminOverviewResponse>(
    "/admin/overview",
    undefined,
    true
  );
}

export async function getAllAdminReports(): Promise<AdminReportsResponse> {
  return apiRequest<AdminReportsResponse>(
    "/admin/reports",
    undefined,
    true
  );
}

export async function updateAdminReportStatus(
  reportId: string,
  status: "approved" | "rejected" | "resolved"
): Promise<UpdateReportStatusResponse> {
  return apiRequest<UpdateReportStatusResponse>(
    `/admin/reports/${encodeURIComponent(reportId)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
    },
    true
  );
}

export async function getAllAdminUsers(): Promise<AdminUsersResponse> {
  return apiRequest<AdminUsersResponse>(
    "/admin/users",
    undefined,
    true
  );
}

export async function getAllAdminShelterRequests(): Promise<AdminShelterRequestsResponse> {
  return apiRequest<AdminShelterRequestsResponse>(
    "/admin/shelter-requests",
    undefined,
    true
  );
}
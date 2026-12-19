import { apiRequest } from "@/lib/api";

export interface ShelterRequest {
  request_id: string;
  shelter_id: string;
  item_name: string;
  category: string;
  quantity: number;
  urgency: string;
  notes?: string;
  delivery_address?: string;
  status: string;
  created_at: string;
}

interface ShelterRequestsResponse {
  success: boolean;
  message: string;
  count: number;
  requests: ShelterRequest[];
}

interface CreateShelterRequestResponse {
  success: boolean;
  message: string;
  request: ShelterRequest;
}

export async function getShelterRequests() {
  return apiRequest<ShelterRequestsResponse>(
    "/shelter/requests",
    undefined,
    true
  );
}

export async function createShelterRequest(payload: {
  item_name: string;
  category: string;
  quantity: number;
  urgency: string;
  notes?: string;
  delivery_address?: string;
}) {
  return apiRequest<CreateShelterRequestResponse>(
    "/shelter/requests",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    true
  );
}
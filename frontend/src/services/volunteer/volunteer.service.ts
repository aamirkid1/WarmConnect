import { apiRequest } from "@/lib/api";

export interface Delivery {
  delivery_id: string;
  volunteer_id?: string;
  allocation_id: string;
  request_id: string;
  centre_id: string;
  shelter_id: string;
  item_name: string;
  category: string;
  quantity: number;
  delivery_address?: string;
  urgency?: string;
  status: string;
  created_at: string;
  claimed_at?: string;
  updated_at?: string;
}

interface DeliveriesResponse {
  success: boolean;
  deliveries: Delivery[];
}

interface DeliveryResponse {
  success: boolean;
  message: string;
  delivery: Delivery;
}

export async function getAvailableDeliveries() {
  const response = await apiRequest<DeliveriesResponse>(
    "/volunteer/deliveries/available",
    undefined,
    true
  );

  return response.deliveries;
}

export async function getMyDeliveries() {
  const response = await apiRequest<DeliveriesResponse>(
    "/volunteer/deliveries/mine",
    undefined,
    true
  );

  return response.deliveries;
}

export async function claimDelivery(deliveryId: string) {
  const response = await apiRequest<DeliveryResponse>(
    `/volunteer/deliveries/${deliveryId}/claim`,
    { method: "POST" },
    true
  );

  return response.delivery;
}

export async function releaseDelivery(deliveryId: string) {
  const response = await apiRequest<DeliveryResponse>(
    `/volunteer/deliveries/${deliveryId}/release`,
    { method: "POST" },
    true
  );

  return response.delivery;
}

export async function updateDeliveryStatus(
  deliveryId: string,
  status: "picked_up" | "in_transit" | "delivered"
) {
  const response = await apiRequest<DeliveryResponse>(
    `/volunteer/deliveries/${deliveryId}/status`,
    {
      method: "POST",
      body: JSON.stringify({ status }),
    },
    true
  );

  return response.delivery;
}

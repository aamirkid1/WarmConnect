
"use client";

import dynamic from "next/dynamic";
import {
  X,
  MapPin,
  Navigation,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";
import { useAuth } from "@/lib/auth/auth-context";
import { USER_ROLES } from "@/lib/auth/roles";
import type { Delivery, DeliveryStatus } from "@/types/delivery";

const DeliveryMap = dynamic(
  () => import("./DeliveryMap"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-64 items-center justify-center rounded-xl bg-slate-100 text-sm text-slate-500">
        Loading map...
      </div>
    ),
  }
);

interface DeliveryDetailsModalProps {
  delivery: Delivery;
  onClose: () => void;
  onClaim?: (id: string) => void;
  onUpdateStatus?: (id: string, status: DeliveryStatus) => void;
  onRelease?: (id: string) => void;
}

function nextAction(status: DeliveryStatus) {
  switch (status) {
    case "Claimed":
      return { label: "Confirm Pickup", next: "Picked Up" as DeliveryStatus };
    case "Picked Up":
      return {
        label: "Start Delivery",
        next: "In Transit" as DeliveryStatus,
      };
    case "In Transit":
      return {
        label: "Confirm Delivery",
        next: "Delivered" as DeliveryStatus,
      };
    default:
      return null;
  }
}

function statusColor(status: DeliveryStatus) {
  switch (status) {
    case "Available":
      return "bg-blue-50 text-blue-700";
    case "Claimed":
      return "bg-amber-50 text-amber-700";
    case "Picked Up":
      return "bg-purple-50 text-purple-700";
    case "In Transit":
      return "bg-orange-50 text-orange-700";
    case "Delivered":
      return "bg-green-50 text-green-700";
  }
}

export default function DeliveryDetailsModal({
  delivery,
  onClose,
  onClaim,
  onUpdateStatus,
  onRelease,
}: DeliveryDetailsModalProps) {
  const { user } = useAuth();
  const isVolunteer = user?.role === USER_ROLES.VOLUNTEER;
  const action = nextAction(delivery.status);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4">
      <div className="my-auto w-full max-w-2xl rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b px-6 py-5">
          <div>
            <h2 className="text-xl font-bold text-[#172B4D]">
              Delivery Details
            </h2>
            <p className="mt-1 text-sm text-slate-500">{delivery.id}</p>
          </div>

          <button
            onClick={onClose}
            aria-label="Close delivery details"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
          >
            <X size={21} />
          </button>
        </div>

        <div className="max-h-[75vh] space-y-5 overflow-y-auto p-6">
          <div className="flex items-center justify-between">
            <span className="text-sm text-slate-500">Current Status</span>
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${statusColor(
                delivery.status
              )}`}
            >
              {delivery.status}
            </span>
          </div>

          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-sm text-slate-500">Resource</p>
            <p className="mt-1 font-semibold text-[#172B4D]">
              {delivery.item}
            </p>
            <p className="mt-1 text-sm text-slate-600">
              Quantity: {delivery.quantity} units
            </p>
          </div>

          <DeliveryMap
            pickupCoordinates={delivery.pickupCoordinates}
            deliveryCoordinates={delivery.deliveryCoordinates}
            pickupLocation={delivery.pickupLocation}
            deliveryLocation={delivery.deliveryLocation}
          />

          <div>
            <p className="text-sm font-semibold text-[#172B4D]">
              Collection Centre
            </p>
            <p className="mt-1 text-sm text-slate-600">{delivery.centre}</p>
            <p className="mt-2 flex items-start gap-2 text-sm text-slate-500">
              <MapPin size={16} className="mt-0.5 shrink-0" />
              {delivery.pickupLocation}
            </p>
          </div>

          <div>
            <p className="text-sm font-semibold text-[#172B4D]">
              Delivery Destination
            </p>
            <p className="mt-1 text-sm text-slate-600">{delivery.shelter}</p>
            <p className="mt-2 flex items-start gap-2 text-sm text-slate-500">
              <Navigation size={16} className="mt-0.5 shrink-0" />
              {delivery.deliveryLocation}
            </p>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-sm text-slate-500">Priority</span>
            <span
              className={`text-sm font-semibold ${
                delivery.urgency === "Urgent"
                  ? "text-red-600"
                  : "text-slate-600"
              }`}
            >
              {delivery.urgency || "Normal"}
            </span>
          </div>

          <div className="text-sm text-slate-500">
            Created: {delivery.date}
          </div>

          {isVolunteer && delivery.status === "Available" && (
            <button
              onClick={() => onClaim?.(delivery.id)}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#E98B45] px-5 py-3 font-semibold text-white hover:bg-[#d77932]"
            >
              Claim Delivery
              <ArrowRight size={18} />
            </button>
          )}

          {isVolunteer && action && (
            <button
              onClick={() => onUpdateStatus?.(delivery.id, action.next)}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#E98B45] px-5 py-3 font-semibold text-white hover:bg-[#d77932]"
            >
              {action.label}
              <ArrowRight size={18} />
            </button>
          )}

          {isVolunteer && delivery.status === "Claimed" && (
            <button
              onClick={() => onRelease?.(delivery.id)}
              className="w-full rounded-lg border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              Release Task
            </button>
          )}

          {delivery.status === "Delivered" && (
            <div className="flex items-center gap-2 rounded-lg bg-green-50 p-4 text-sm text-green-700">
              <CheckCircle2 size={19} />
              Delivery marked as complete.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

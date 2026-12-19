"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import {
  ShieldCheck,
  LayoutDashboard,
  ClipboardList,
  Plus,
  Package,
  Truck,
  Clock,
  CheckCircle2,
  AlertTriangle,
  MapPin,
  LogOut,
  ArrowRight,
  X,
  Menu,
  Boxes,
} from "lucide-react";

import ProtectedRoute from "../../components/auth/protected-route";
import { USER_ROLES } from "../../src/lib/auth/roles";
import { useAuth } from "../../src/lib/auth/auth-context";

import {
  getShelterRequests,
  createShelterRequest,
  ShelterRequest as ApiShelterRequest,
} from "../../src/services/shelter/shelter.service";

type RequestStatus = "Pending" | "Approved" | "Allocated" | "Delivered";
type Urgency = "Normal" | "Urgent";

type ShelterRequest = {
  id: string;
  item: string;
  quantity: number;
  delivered: number;
  urgency: Urgency;
  status: RequestStatus;
  deadline: string;
};

function mapRequest(request: ApiShelterRequest): ShelterRequest {
  let displayStatus: RequestStatus = "Pending";

  if (request.status.toLowerCase() === "allocated") {
    displayStatus = "Allocated";
  } else if (request.status.toLowerCase() === "delivered") {
    displayStatus = "Delivered";
  } else if (request.status.toLowerCase() === "approved") {
    displayStatus = "Approved";
  }

  return {
    id: request.request_id,
    item: request.item_name,
    quantity: request.quantity,
    delivered: displayStatus === "Delivered" ? request.quantity : 0,
    urgency:
      request.urgency.toLowerCase() === "high" ||
      request.urgency.toLowerCase() === "critical"
        ? "Urgent"
        : "Normal",
    status: displayStatus,
    deadline: "—",
  };
}

export default function ShelterDashboard() {
  const { user, logout } = useAuth();

  const [requests, setRequests] = useState<ShelterRequest[]>([]);
  const [loadingRequests, setLoadingRequests] = useState(true);
  const [requestError, setRequestError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [success, setSuccess] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [item, setItem] = useState("Blankets");
  const [category, setCategory] = useState("Winter Bedding");
  const [quantity, setQuantity] = useState("20");
  const [urgency, setUrgency] = useState<Urgency>("Normal");
  const [reason, setReason] = useState("");
  const [deadline, setDeadline] = useState("2026-12-20");

  useEffect(() => {
    async function loadRequests() {
      try {
        setRequestError("");

        const response = await getShelterRequests();

        setRequests(response.requests.map(mapRequest));
      } catch (error) {
        console.error("Failed to load shelter requests:", error);
        setRequestError("Unable to load your requests. Please try again.");
      } finally {
        setLoadingRequests(false);
      }
    }

    loadRequests();
  }, []);
  
  const pending = requests.filter((r) => r.status === "Pending").length;
  const approved = requests.filter((r) => r.status === "Approved").length;
  const allocated = requests.filter((r) => r.status === "Allocated").length;
  const delivered = requests.filter((r) => r.status === "Delivered").length;

  const urgent = requests.filter(
    (r) => r.urgency === "Urgent" && r.status !== "Delivered"
  ).length;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    // Prevent multiple submissions while the current request is processing.
    if (isSubmitting) return;

    setIsSubmitting(true);
    setSuccess("");

    try {
      // Keep the existing urgent-request validation.
      if (urgency === "Urgent" && reason.trim().length < 5) {
        setSuccess("Please provide a clear reason for urgent prioritization.");
        return;
      }

      const requestedQuantity = Number(quantity);

      // Keep the existing quantity validation.
      if (!Number.isInteger(requestedQuantity) || requestedQuantity <= 0) {
        setSuccess("Please enter a valid quantity greater than zero.");
        return;
      }

      await createShelterRequest({
        submission_id: crypto.randomUUID(),
        item_name: item,
        category: category,
        quantity: requestedQuantity,
        urgency: urgency === "Urgent" ? "high" : "normal",
        notes: reason.trim(),
      });

      // Reload from the backend so the UI reflects the persisted request.
      const refreshedResponse = await getShelterRequests();
      setRequests(refreshedResponse.requests.map(mapRequest));

      setShowForm(false);
      setSuccess("Your shelter request was submitted successfully.");

      setItem("Blankets");
      setCategory("Winter Bedding");
      setQuantity("20");
      setUrgency("Normal");
      setReason("");
      setDeadline("2026-12-20");
    } catch (error) {
      console.error("Failed to create shelter request:", error);
      setSuccess(
        error instanceof Error
          ? error.message
          : "Failed to submit your request. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  function statusStyle(status: RequestStatus) {
    switch (status) {
      case "Approved":
        return "bg-blue-50 text-blue-700";
      case "Allocated":
        return "bg-purple-50 text-purple-700";
      case "Delivered":
        return "bg-green-50 text-green-700";
      default:
        return "bg-amber-50 text-amber-700";
    }
  }

  return (
    <ProtectedRoute allowedRoles={[USER_ROLES.SHELTER]}>
      <main className="min-h-screen bg-[#F5F3EE] text-slate-800">
        {/* Mobile Header */}
        <div className="flex items-center justify-between border-b bg-white px-5 py-4 lg:hidden">
          <div className="flex items-center gap-2 font-bold text-[#172B4D]">
            <ShieldCheck className="text-[#E98B45]" />
            WarmConnect
          </div>

          <button
            onClick={() => setMobileMenu(!mobileMenu)}
            aria-label="Toggle menu"
            className="rounded-lg p-2 hover:bg-slate-100"
          >
            {mobileMenu ? <X /> : <Menu />}
          </button>
        </div>

        <div className="flex min-h-screen">
          {/* Sidebar */}
          <aside
            className={`${
              mobileMenu ? "block" : "hidden"
            } fixed inset-y-0 left-0 z-40 w-64 border-r border-slate-200 bg-white lg:block`}
          >
            <div className="flex h-20 items-center gap-3 border-b px-6">
              <div className="rounded-xl bg-[#172B4D] p-2.5 text-white">
                <ShieldCheck size={24} />
              </div>

              <div>
                <h1 className="font-bold text-[#172B4D]">WarmConnect</h1>
                <p className="text-xs text-slate-500">
                  Winter Relief Network
                </p>
              </div>
            </div>

            <div className="px-4 py-6">
              <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                Shelter Workspace
              </p>

              <nav className="space-y-1">
                <Link
                  href="/shelter"
                  className="flex items-center gap-3 rounded-lg bg-orange-50 px-3 py-3 font-semibold text-[#172B4D]"
                >
                  <LayoutDashboard size={19} />
                  Overview
                </Link>

                <button
                  onClick={() => {
                    setShowForm(true);
                    setMobileMenu(false);
                  }}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-slate-600 hover:bg-slate-100"
                >
                  <Plus size={19} />
                  Create Request
                </button>

                <a
                  href="#requests"
                  className="flex items-center gap-3 rounded-lg px-3 py-3 text-slate-600 hover:bg-slate-100"
                >
                  <ClipboardList size={19} />
                  My Requests
                </a>

                <a
                  href="#deliveries"
                  className="flex items-center gap-3 rounded-lg px-3 py-3 text-slate-600 hover:bg-slate-100"
                >
                  <Truck size={19} />
                  Delivery Tracking
                </a>
              </nav>
            </div>

            {/* Account and Logout */}
            <div className="absolute bottom-0 w-full border-t p-4">
              <div className="mb-3 rounded-xl bg-slate-50 p-3">
                <p className="text-sm font-semibold text-[#172B4D]">
                  {user?.name || "Shelter Account"}
                </p>
                <p className="text-xs text-slate-500">{user?.email}</p>
              </div>

              <button
                onClick={logout}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm text-slate-600 hover:bg-slate-100"
              >
                <LogOut size={18} />
                Sign Out
              </button>
            </div>
          </aside>

          {/* Main Content */}
          <section className="min-w-0 flex-1 lg:ml-64">
            <header className="hidden h-20 items-center justify-between border-b bg-white px-8 lg:flex">
              <div>
                <p className="text-sm text-slate-500">Shelter Workspace</p>
                <h2 className="text-lg font-bold text-[#172B4D]">
                  Shelter Overview
                </h2>
              </div>

              <button
                onClick={() => setShowForm(true)}
                className="flex items-center gap-2 rounded-lg bg-[#E98B45] px-5 py-3 font-semibold text-white hover:bg-[#d77932]"
              >
                <Plus size={18} />
                Create Request
              </button>
            </header>

            <div className="mx-auto max-w-7xl space-y-8 p-5 md:p-8">
              {/* Welcome Banner */}
              <div className="flex flex-col justify-between gap-5 rounded-2xl bg-[#172B4D] p-7 text-white md:flex-row md:items-center">
                <div>
                  <p className="text-sm text-slate-300">Shelter Operations</p>

                  <h1 className="mt-2 text-2xl font-bold md:text-3xl">
                    Shelter Resource Dashboard
                  </h1>

                  <p className="mt-2 max-w-xl text-sm leading-6 text-slate-300">
                    Manage your winter relief shortages, submit resource
                    requests and coordinate deliveries with relief centres.
                  </p>
                </div>

                <button
                  onClick={() => setShowForm(true)}
                  className="flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#E98B45] px-5 py-3 font-semibold text-white hover:bg-[#d77932]"
                >
                  <Plus size={18} />
                  New Request
                </button>
              </div>

              {success && (
                <div
                  role="status"
                  className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-700"
                >
                  {success}
                </div>
              )}

              {/* KPI Cards */}
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-slate-500">Total Requests</p>
                    <ClipboardList className="text-[#E98B45]" size={21} />
                  </div>

                  <p className="mt-4 text-3xl font-bold text-[#172B4D]">
                    {requests.length}
                  </p>

                  <p className="mt-2 text-xs text-slate-400">
                    All resource requests
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-slate-500">Awaiting Review</p>
                    <Clock className="text-amber-500" size={21} />
                  </div>

                  <p className="mt-4 text-3xl font-bold text-[#172B4D]">
                    {pending}
                  </p>

                  <p className="mt-2 text-xs text-slate-400">
                    Pending requests
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-slate-500">In Progress</p>
                    <Truck className="text-purple-500" size={21} />
                  </div>

                  <p className="mt-4 text-3xl font-bold text-[#172B4D]">
                    {approved + allocated}
                  </p>

                  <p className="mt-2 text-xs text-slate-400">
                    Approved or allocated
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-slate-500">Delivered</p>
                    <CheckCircle2 className="text-green-500" size={21} />
                  </div>

                  <p className="mt-4 text-3xl font-bold text-[#172B4D]">
                    {delivered}
                  </p>

                  <p className="mt-2 text-xs text-slate-400">
                    Completed requests
                  </p>
                </div>
              </div>

              {/* Urgent Needs & Shortage Summary */}
              <div className="grid gap-5 lg:grid-cols-2">
                <div className="rounded-xl border border-red-100 bg-white p-6 shadow-sm">
                  <div className="flex items-start gap-4">
                    <div className="rounded-xl bg-red-50 p-3 text-red-600">
                      <AlertTriangle size={24} />
                    </div>

                    <div>
                      <h2 className="font-bold text-[#172B4D]">
                        Urgent Shortages
                      </h2>

                      <p className="mt-1 text-sm text-slate-500">
                        Open requests marked as urgent.
                      </p>

                      <p className="mt-3 text-3xl font-bold text-red-600">
                        {urgent}
                      </p>

                      <p className="text-xs text-slate-400">
                        Requests requiring priority attention
                      </p>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="flex items-start gap-4">
                    <div className="rounded-xl bg-orange-50 p-3 text-[#E98B45]">
                      <Boxes size={24} />
                    </div>

                    <div>
                      <h2 className="font-bold text-[#172B4D]">
                        Resource Coordination
                      </h2>

                      <p className="mt-2 text-sm leading-6 text-slate-500">
                        Your requests are reviewed and matched with available
                        collection centre stock. Allocations and delivery
                        progress will be tracked here.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Requests Table */}
              <div
                id="requests"
                className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
              >
                <div className="flex flex-col justify-between gap-3 border-b p-6 sm:flex-row sm:items-center">
                  <div>
                    <h2 className="font-bold text-[#172B4D]">
                      Resource Requests
                    </h2>

                    <p className="mt-1 text-sm text-slate-500">
                      Monitor your requested items and their fulfilment status.
                    </p>
                  </div>

                  <button
                    onClick={() => setShowForm(true)}
                    className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-[#172B4D] hover:border-[#E98B45]"
                  >
                    <Plus size={16} />
                    New Request
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[700px] text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="px-6 py-4">Request ID / Item</th>
                        <th className="px-6 py-4">Requested</th>
                        <th className="px-6 py-4">Delivered</th>
                        <th className="px-6 py-4">Urgency</th>
                        <th className="px-6 py-4">Status</th>
                        <th className="px-6 py-4">Deadline</th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-100">
                      {loadingRequests ? (
                        <tr>
                          <td colSpan={6} className="px-6 py-10 text-center text-slate-500">
                            Loading your requests...
                          </td>
                        </tr>
                      ) : requestError ? (
                        <tr>
                          <td colSpan={6} className="px-6 py-10 text-center text-red-600">
                            {requestError}
                          </td>
                        </tr>
                      ) : requests.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-6 py-10 text-center text-slate-500">
                            You haven't submitted any requests yet.
                          </td>
                        </tr>
                      ) : (
                        requests.map((request) => (
                          <tr key={request.id} className="hover:bg-slate-50">
                            <td className="px-6 py-4">
                              <p className="font-semibold text-[#172B4D]">
                                {request.id}
                              </p>

                              <p className="mt-1 text-slate-500">
                                {request.item}
                              </p>
                            </td>

                            <td className="px-6 py-4 text-slate-600">
                              {request.quantity}
                            </td>

                            <td className="px-6 py-4 text-slate-600">
                              {request.delivered} / {request.quantity}
                            </td>

                            <td className="px-6 py-4">
                              {request.urgency === "Urgent" ? (
                                <span className="flex items-center gap-1 font-semibold text-red-600">
                                  <AlertTriangle size={15} />
                                  Urgent
                                </span>
                              ) : (
                                <span className="text-slate-500">Normal</span>
                              )}
                            </td>

                            <td className="px-6 py-4">
                              <span
                                className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyle(
                                  request.status
                                )}`}
                              >
                                {request.status}
                              </span>
                            </td>

                            <td className="px-6 py-4 text-slate-500">
                              {request.deadline}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="flex items-center justify-between border-t px-6 py-4 text-xs text-slate-400">
                  <span>Showing {requests.length} requests</span>
                  <span>Live data · Shelter requests</span>
                </div>
              </div>

              {/* Delivery Tracking */}
              <div
                id="deliveries"
                className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
                    <Truck size={24} />
                  </div>

                  <div>
                    <h2 className="font-bold text-[#172B4D]">
                      Delivery Tracking
                    </h2>

                    <p className="text-sm text-slate-500">
                      Follow allocations and deliveries for your shelter.
                    </p>
                  </div>
                </div>

                <div className="mt-6 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
                  <MapPin className="mx-auto text-slate-400" size={28} />

                  <p className="mt-3 font-semibold text-[#172B4D]">
                    Delivery tracking workspace
                  </p>

                  <p className="mt-2 text-sm text-slate-500">
                    Live volunteer tracking, pickup confirmation and delivery
                    receipts will be enabled in a later integration phase.
                  </p>
                </div>
              </div>

              {/* Responsible Requesting */}
              <div className="flex gap-4 rounded-xl border border-orange-100 bg-orange-50 p-5">
                <ShieldCheck className="shrink-0 text-[#E98B45]" size={24} />

                <div>
                  <h3 className="font-semibold text-[#172B4D]">
                    Responsible Resource Requests
                  </h3>

                  <p className="mt-1 text-sm leading-6 text-slate-600">
                    Submit accurate quantities and realistic deadlines. Mark a
                    request urgent only when a genuine time-sensitive shortage
                    exists, and provide a clear reason for prioritization.
                  </p>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Create Request Modal */}
        {showForm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4">
            <div className="my-auto w-full max-w-2xl rounded-2xl bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b px-6 py-5">
                <div>
                  <h2 className="text-xl font-bold text-[#172B4D]">
                    Create Shelter Request
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    Request resources based on your shelter's current needs.
                  </p>
                </div>

                <button
                  onClick={() => setShowForm(false)}
                  aria-label="Close request form"
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                >
                  <X size={21} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5 p-6">
                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm font-medium">
                      Resource item
                    </label>

                    <select
                      value={item}
                      onChange={(e) => {
                        const selectedItem = e.target.value;

                        setItem(selectedItem);
                        setCategory(
                          selectedItem === "Blankets" ? "Winter Bedding" : "Winter Relief"
                        );
                      }}
                      className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-[#E98B45]"
                    >
                      <option>Blankets</option>
                      <option>Winter Jackets</option>
                      <option>Warm Clothing</option>
                      <option>Socks</option>
                      <option>Gloves</option>
                      <option>Winter Kits</option>
                      <option>Other Essential Items</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium">
                      Quantity required
                    </label>

                    <input
                      type="number"
                      min="1"
                      required
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-[#E98B45]"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium">
                      Required by
                    </label>

                    <input
                      type="date"
                      required
                      min="2026-12-17"
                      value={deadline}
                      onChange={(e) => setDeadline(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-[#E98B45]"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium">
                      Priority
                    </label>

                    <select
                      value={urgency}
                      onChange={(e) => setUrgency(e.target.value as Urgency)}
                      className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-[#E98B45]"
                    >
                      <option value="Normal">Normal</option>
                      <option value="Urgent">Urgent</option>
                    </select>
                  </div>
                </div>

                {urgency === "Urgent" && (
                  <div>
                    <label className="mb-2 block text-sm font-medium">
                      Reason for urgency
                    </label>

                    <textarea
                      required
                      minLength={5}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="Describe the immediate shortage or time-sensitive need"
                      rows={3}
                      className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-[#E98B45]"
                    />
                  </div>
                )}

                <div className="rounded-lg bg-blue-50 p-4 text-sm text-blue-700">
                  New requests will initially be marked Pending until they are
                  reviewed by operations.
                </div>

                <div className="flex flex-col-reverse gap-3 border-t pt-5 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    onClick={() => setShowForm(false)}
                    className="rounded-lg border border-slate-200 px-5 py-3 font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className={`flex items-center justify-center gap-2 rounded-lg px-5 py-3 font-semibold text-white ${
                      isSubmitting
                        ? "cursor-not-allowed bg-orange-300"
                        : "bg-[#E98B45] hover:bg-[#d77932]"
                    }`}
                  >
                    {isSubmitting ? "Submitting..." : "Submit Request"}
                    {!isSubmitting && <ArrowRight size={18} />}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </ProtectedRoute>
  );
}
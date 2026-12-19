
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  LayoutDashboard,
  ClipboardList,
  Truck,
  MapPin,
  Clock,
  Package,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  LogOut,
  Menu,
  X,
  Search,
  Navigation,
  Phone,
  CalendarDays,
  CircleCheck,
} from "lucide-react";
import {
  getAvailableDeliveries,
  getMyDeliveries,
  claimDelivery as claimDeliveryApi,
  releaseDelivery as releaseDeliveryApi,
  updateDeliveryStatus as updateDeliveryStatusApi,
  type Delivery as ApiDelivery,
} from "@/services/volunteer/volunteer.service";
import ProtectedRoute from "../../components/auth/protected-route";
import { USER_ROLES } from "../../src/lib/auth/roles";


type DeliveryStatus =
  | "Available"
  | "Claimed"
  | "Picked Up"
  | "In Transit"
  | "Delivered";

type Delivery = {
  id: string;
  shelter: string;
  centre: string;
  item: string;
  quantity: number;
  pickupLocation: string;
  deliveryLocation: string;
  urgency?: "Normal" | "Urgent";
  date: string;
  status: DeliveryStatus;
  volunteer?: string;
};

function mapDelivery(
  delivery: ApiDelivery,
  isMine: boolean
): Delivery {
  const statusMap: Record<string, DeliveryStatus> = {
    available: "Available",
    claimed: "Claimed",
    picked_up: "Picked Up",
    in_transit: "In Transit",
    delivered: "Delivered",
  };

  return {
    id: delivery.delivery_id,
    shelter: `Shelter ${delivery.shelter_id}`,
    centre: `Centre ${delivery.centre_id}`,
    item: delivery.item_name,
    quantity: delivery.quantity,
    urgency: delivery.urgency?.toLowerCase() === "urgent" ? "Urgent" : "Normal",
    pickupLocation: `Collection Centre: ${delivery.centre_id}`,
    deliveryLocation: delivery.delivery_address || `Shelter: ${delivery.shelter_id}`,
    date: new Date(delivery.created_at).toLocaleDateString(),
    status: statusMap[delivery.status] || "Claimed",
    volunteer: isMine ? "You" : undefined,
  };
}

export default function VolunteerDashboard() {
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("Available");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [success, setSuccess] = useState("");
  const [selectedDelivery, setSelectedDelivery] = useState<Delivery | null>(
    null
  );

  useEffect(() => {
    async function loadDeliveries() {
      try {
        setLoading(true);
        setError("");

        const [available, mine] = await Promise.all([
          getAvailableDeliveries(),
          getMyDeliveries(),
        ]);

        const mappedDeliveries = [
          ...available.map((delivery) => mapDelivery(delivery, false)),
          ...mine.map((delivery) => mapDelivery(delivery, true)),
        ];

        setDeliveries(mappedDeliveries);
      } catch (error) {
        setError(
          error instanceof Error
            ? error.message
            : "Failed to load deliveries."
        );
      } finally {
        setLoading(false);
      }
    }

    loadDeliveries();
  }, []);

  const available = deliveries.filter((d) => d.status === "Available");
  const claimed = deliveries.filter((d) => d.status === "Claimed");
  const inTransit = deliveries.filter((d) => d.status === "In Transit");
  const delivered = deliveries.filter((d) => d.status === "Delivered");

  const activeDeliveries = deliveries.filter(
    (d) =>
      d.volunteer === "You" &&
      ["Claimed", "Picked Up", "In Transit"].includes(d.status)
  );

  const filteredDeliveries = deliveries.filter((delivery) => {
    const matchesSearch =
      `${delivery.id} ${delivery.shelter} ${delivery.centre} ${delivery.item}`
        .toLowerCase()
        .includes(search.toLowerCase());

    const matchesFilter =
      filter === "All" ||
      delivery.status === filter ||
      (filter === "My Tasks" && delivery.volunteer === "You");

    return matchesSearch && matchesFilter;
  });

  async function updateStatus(id: string, status: DeliveryStatus) {
    const statusMap: Partial<
      Record<DeliveryStatus, "picked_up" | "in_transit" | "delivered">
    > = {
      "Picked Up": "picked_up",
      "In Transit": "in_transit",
      Delivered: "delivered",
    };

    const apiStatus = statusMap[status];

    if (!apiStatus) return;

    const labels: Record<string, string> = {
      "Picked Up": "Pickup confirmed. Resources are now with you.",
      "In Transit": "Delivery marked as in transit.",
      Delivered: "Delivery marked as delivered.",
    };

    try {
      setError("");
      setSuccess("");

      await updateDeliveryStatusApi(id, apiStatus);

      const [available, mine] = await Promise.all([
        getAvailableDeliveries(),
        getMyDeliveries(),
      ]);

      setDeliveries([
        ...available.map((delivery) => mapDelivery(delivery, false)),
        ...mine.map((delivery) => mapDelivery(delivery, true)),
      ]);

      setSuccess(`${id}: ${labels[status]}`);
      setSelectedDelivery(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update this delivery."
      );
    }
  }

  async function claimDelivery(id: string) {
    try {
      setError("");
      setSuccess("");

      await claimDeliveryApi(id);

      const [available, mine] = await Promise.all([
        getAvailableDeliveries(),
        getMyDeliveries(),
      ]);

      setDeliveries([
        ...available.map((delivery) => mapDelivery(delivery, false)),
        ...mine.map((delivery) => mapDelivery(delivery, true)),
      ]);

      setSuccess(`${id}: Delivery task successfully claimed.`);
      setSelectedDelivery(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to claim this delivery."
      );
    }
  }

  async function releaseDelivery(id: string) {
    try {
      setError("");
      setSuccess("");

      await releaseDeliveryApi(id);

      const [available, mine] = await Promise.all([
        getAvailableDeliveries(),
        getMyDeliveries(),
      ]);

      setDeliveries([
        ...available.map((delivery) => mapDelivery(delivery, false)),
        ...mine.map((delivery) => mapDelivery(delivery, true)),
      ]);

      setSuccess(`${id}: Delivery task successfully released.`);
      setSelectedDelivery(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to release this delivery."
      );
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

  function nextAction(status: DeliveryStatus) {
    switch (status) {
      case "Claimed":
        return { label: "Confirm Pickup", next: "Picked Up" as DeliveryStatus };
      case "Picked Up":
        return { label: "Start Delivery", next: "In Transit" as DeliveryStatus };
      case "In Transit":
        return {
          label: "Confirm Delivery",
          next: "Delivered" as DeliveryStatus,
        };
      default:
        return null;
    }
  }

  return (
    <ProtectedRoute allowedRoles={[USER_ROLES.VOLUNTEER]}>
      <main className="min-h-screen bg-[#F5F3EE] text-slate-800">
        {/* Mobile Header */}
        <header className="flex items-center justify-between border-b bg-white px-5 py-4 lg:hidden">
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
        </header>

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
                <p className="text-xs text-slate-500">Winter Relief Network</p>
              </div>
            </div>

            <div className="px-4 py-6">
              <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                Volunteer Workspace
              </p>

              <nav className="space-y-1">
                <Link
                  href="/volunteer"
                  className="flex items-center gap-3 rounded-lg bg-orange-50 px-3 py-3 font-semibold text-[#172B4D]"
                >
                  <LayoutDashboard size={19} />
                  Overview
                </Link>

                <a
                  href="#deliveries"
                  className="flex items-center gap-3 rounded-lg px-3 py-3 text-slate-600 hover:bg-slate-100"
                >
                  <ClipboardList size={19} />
                  Delivery Tasks
                </a>

                <a
                  href="#my-deliveries"
                  className="flex items-center gap-3 rounded-lg px-3 py-3 text-slate-600 hover:bg-slate-100"
                >
                  <Truck size={19} />
                  My Deliveries
                </a>

                <a
                  href="#activity"
                  className="flex items-center gap-3 rounded-lg px-3 py-3 text-slate-600 hover:bg-slate-100"
                >
                  <CircleCheck size={19} />
                  Delivery Activity
                </a>
              </nav>
            </div>

            <div className="absolute bottom-0 w-full border-t p-4">
              <div className="mb-3 rounded-xl bg-slate-50 p-3">
                <p className="text-sm font-semibold text-[#172B4D]">
                  Relief Volunteer
                </p>
                <p className="text-xs text-slate-500">Volunteer Workspace</p>
              </div>

              <Link
                href="/login"
                className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm text-slate-600 hover:bg-slate-100"
              >
                <LogOut size={18} />
                Sign Out
              </Link>
            </div>
          </aside>

          {/* Main Content */}
          <section className="min-w-0 flex-1 lg:ml-64">
            <header className="hidden h-20 items-center justify-between border-b bg-white px-8 lg:flex">
              <div>
                <p className="text-sm text-slate-500">Volunteer Workspace</p>
                <h2 className="text-lg font-bold text-[#172B4D]">
                  Delivery Coordination
                </h2>
              </div>

              <div className="flex items-center gap-3">
                <div className="rounded-full bg-orange-50 px-4 py-2 text-sm font-semibold text-[#172B4D]">
                  Volunteer Account
                </div>
              </div>
            </header>

            <div className="mx-auto max-w-7xl space-y-8 p-5 md:p-8">
              {/* Welcome Banner */}
              <div className="rounded-2xl bg-[#172B4D] p-7 text-white">
                <p className="text-sm text-slate-300">Volunteer Operations</p>

                <h1 className="mt-2 text-2xl font-bold md:text-3xl">
                  Welcome to WarmConnect
                </h1>

                <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300">
                  Help winter relief resources reach people who need them.
                  Claim delivery tasks, coordinate pickups and confirm deliveries.
                </p>

                <a
                  href="#deliveries"
                  className="mt-6 flex items-center justify-center gap-2 rounded-lg bg-[#E98B45] px-5 py-3 font-semibold text-white hover:bg-[#d77932] sm:inline-flex"
                >
                  <Truck size={18} />
                  Find Delivery Tasks
                  <ArrowRight size={18} />
                </a>
              </div>

              {success && (
                <div
                  role="status"
                  className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700"
                >
                  {success}
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                >
                  {error}
                </div>
              )}

              {/* KPI Cards */}
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-slate-500">Available Tasks</p>
                    <ClipboardList className="text-[#E98B45]" size={21} />
                  </div>
                  <p className="mt-4 text-3xl font-bold text-[#172B4D]">
                    {available.length}
                  </p>
                  <p className="mt-2 text-xs text-slate-400">
                    Ready to be claimed
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-slate-500">My Active Deliveries</p>
                    <Truck className="text-purple-500" size={21} />
                  </div>
                  <p className="mt-4 text-3xl font-bold text-[#172B4D]">
                    {activeDeliveries.length}
                  </p>
                  <p className="mt-2 text-xs text-slate-400">
                    Claimed or on the way
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-slate-500">In Transit</p>
                    <Navigation className="text-orange-500" size={21} />
                  </div>
                  <p className="mt-4 text-3xl font-bold text-[#172B4D]">
                    {inTransit.length}
                  </p>
                  <p className="mt-2 text-xs text-slate-400">
                    Currently being delivered
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-slate-500">Completed Deliveries</p>
                    <CheckCircle2 className="text-green-500" size={21} />
                  </div>
                  <p className="mt-4 text-3xl font-bold text-[#172B4D]">
                    {delivered.length}
                  </p>
                  <p className="mt-2 text-xs text-slate-400">
                    Delivery marked complete
                  </p>
                </div>
              </div>

              {/* Urgent Tasks */}
              {available.some((d) => d.urgency === "Urgent") && (
                <div className="flex gap-4 rounded-xl border border-red-100 bg-white p-6 shadow-sm">
                  <div className="rounded-xl bg-red-50 p-3 text-red-600">
                    <AlertTriangle size={24} />
                  </div>

                  <div className="flex-1">
                    <h2 className="font-bold text-[#172B4D]">
                      Urgent Delivery Tasks
                    </h2>

                    <p className="mt-1 text-sm text-slate-500">
                      Some delivery tasks are marked urgent. Prioritize them
                      where possible to help meet immediate winter relief needs.
                    </p>

                    <a
                      href="#deliveries"
                      className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-red-600 hover:underline"
                    >
                      View urgent tasks
                      <ArrowRight size={16} />
                    </a>
                  </div>
                </div>
              )}

              {/* My Active Deliveries */}
              <div
                id="my-deliveries"
                className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
              >
                <div className="border-b p-6">
                  <h2 className="font-bold text-[#172B4D]">
                    My Active Deliveries
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    Manage your claimed deliveries and update their progress.
                  </p>
                </div>

                {activeDeliveries.length === 0 ? (
                  <div className="p-10 text-center">
                    <Truck className="mx-auto text-slate-300" size={35} />
                    <p className="mt-3 font-semibold text-[#172B4D]">
                      No active deliveries
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      Claim an available task to get started.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {activeDeliveries.map((delivery) => {
                      const action = nextAction(delivery.status);

                      return (
                        <div
                          key={delivery.id}
                          className="flex flex-col justify-between gap-5 p-6 lg:flex-row lg:items-center"
                        >
                          <div className="flex gap-4">
                            <div className="h-fit rounded-xl bg-orange-50 p-3 text-[#E98B45]">
                              <Package size={23} />
                            </div>

                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="font-bold text-[#172B4D]">
                                  {delivery.id}
                                </h3>

                                <span
                                  className={`rounded-full px-3 py-1 text-xs font-semibold ${statusColor(
                                    delivery.status
                                  )}`}
                                >
                                  {delivery.status}
                                </span>
                              </div>

                              <p className="mt-1 text-sm text-slate-600">
                                {delivery.item} · {delivery.quantity} units
                              </p>

                              <p className="mt-2 text-sm text-slate-500">
                                Destination: {delivery.shelter}
                              </p>

                              <div className="mt-3 space-y-2 text-xs text-slate-500">
                                <div className="flex items-start gap-2">
                                  <MapPin size={15} className="mt-0.5 shrink-0" />
                                  <span>Pickup: {delivery.pickupLocation}</span>
                                </div>

                                <div className="flex items-start gap-2">
                                  <Navigation size={15} className="mt-0.5 shrink-0" />
                                  <span>Drop-off: {delivery.deliveryLocation}</span>
                                </div>
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-3 lg:justify-end">
                            {action && (
                              <button
                                onClick={() =>
                                  updateStatus(delivery.id, action.next)
                                }
                                className="flex items-center justify-center gap-2 rounded-lg bg-[#E98B45] px-4 py-3 text-sm font-semibold text-white hover:bg-[#d77932]"
                              >
                                {action.label}
                                <ArrowRight size={16} />
                              </button>
                            )}

                            <button
                              onClick={() => setSelectedDelivery(delivery)}
                              className="rounded-lg border border-slate-200 px-4 py-3 text-sm font-semibold text-[#172B4D] hover:bg-slate-50"
                            >
                              View Details
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Available Tasks */}
              <div
                id="deliveries"
                className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
              >
                <div className="flex flex-col justify-between gap-4 border-b p-6 sm:flex-row sm:items-center">
                  <div>
                    <h2 className="font-bold text-[#172B4D]">
                      Delivery Tasks
                    </h2>

                    <p className="mt-1 text-sm text-slate-500">
                      Find and claim deliveries that fit your availability.
                    </p>
                  </div>

                  <div className="relative">
                    <Search
                      size={17}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search tasks..."
                      className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-4 text-sm outline-none focus:border-[#E98B45] sm:w-64"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 border-b px-6 py-4">
                  {["All", "Available", "My Tasks", "In Transit", "Delivered"].map(
                    (item) => (
                      <button
                        key={item}
                        onClick={() => setFilter(item)}
                        className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                          filter === item
                            ? "bg-[#172B4D] text-white"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        {item}
                      </button>
                    )
                  )}
                </div>

                <div className="divide-y divide-slate-100">
                  {loading ? (
                    <div className="p-8 text-center text-sm text-slate-500">
                      Loading delivery tasks...
                    </div>
                  ) : filteredDeliveries.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-500">
                      No delivery tasks found.
                    </div>
                  ) : (
                    filteredDeliveries.map((delivery) => (
                    <div
                      key={delivery.id}
                      className="flex flex-col justify-between gap-5 p-6 lg:flex-row lg:items-center"
                    >
                      <div className="flex gap-4">
                        <div className="h-fit rounded-xl bg-slate-100 p-3 text-[#172B4D]">
                          <Package size={23} />
                        </div>

                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-bold text-[#172B4D]">
                              {delivery.id}
                            </h3>

                            <span
                              className={`rounded-full px-3 py-1 text-xs font-semibold ${statusColor(
                                delivery.status
                              )}`}
                            >
                              {delivery.status}
                            </span>

                            {delivery.urgency === "Urgent" && (
                              <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-600">
                                Urgent
                              </span>
                            )}
                          </div>

                          <p className="mt-2 text-sm text-slate-600">
                            {delivery.item} · {delivery.quantity} units
                          </p>

                          <p className="mt-1 text-sm text-slate-500">
                            Destination: {delivery.shelter}
                          </p>

                          <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-500">
                            <span className="flex items-center gap-1.5">
                              <WarehouseIcon />
                              {delivery.centre}
                            </span>

                            <span className="flex items-center gap-1.5">
                              <CalendarDays size={14} />
                              {delivery.date}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-3 lg:justify-end">
                        {delivery.status === "Available" ? (
                          <button
                            onClick={() => claimDelivery(delivery.id)}
                            className="flex items-center justify-center gap-2 rounded-lg bg-[#E98B45] px-5 py-3 text-sm font-semibold text-white hover:bg-[#d77932]"
                          >
                            Claim Delivery
                            <ArrowRight size={16} />
                          </button>
                        ) : delivery.volunteer === "You" ? (
                          <button
                            onClick={() => setSelectedDelivery(delivery)}
                            className="rounded-lg border border-slate-200 px-4 py-3 text-sm font-semibold text-[#172B4D] hover:bg-slate-50"
                          >
                            Manage Delivery
                          </button>
                        ) : (
                          <span className="rounded-lg bg-slate-100 px-4 py-3 text-xs text-slate-500">
                            Assigned to another volunteer
                          </span>
                        )}

                        <button
                          onClick={() => setSelectedDelivery(delivery)}
                          className="rounded-lg border border-slate-200 px-4 py-3 text-sm font-semibold text-[#172B4D] hover:bg-slate-50"
                        >
                          Details
                        </button>
                      </div>
                    </div>
                  )))}
                </div>

                {filteredDeliveries.length === 0 && (
                  <div className="p-10 text-center text-sm text-slate-500">
                    No delivery tasks match your search or filter.
                  </div>
                )}

                <div className="border-t px-6 py-4 text-xs text-slate-400">
                  {filteredDeliveries.length} delivery tasks shown
                </div>
              </div>

              {/* Activity Summary */}
              <div
                id="activity"
                className="grid gap-5 md:grid-cols-3"
              >
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="rounded-lg bg-amber-50 p-2 text-amber-600">
                      <Clock size={20} />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-[#172B4D]">
                        Awaiting Pickup
                      </p>
                      <p className="text-xs text-slate-500">
                        {claimed.length} claimed tasks
                      </p>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="rounded-lg bg-orange-50 p-2 text-orange-600">
                      <Truck size={20} />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-[#172B4D]">
                        On the Way
                      </p>
                      <p className="text-xs text-slate-500">
                        {inTransit.length} in transit
                      </p>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="rounded-lg bg-green-50 p-2 text-green-600">
                      <CheckCircle2 size={20} />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-[#172B4D]">
                        Completed
                      </p>
                      <p className="text-xs text-slate-500">
                        {delivered.length} delivery confirmations
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="flex flex-col justify-between gap-3 rounded-xl border border-orange-100 bg-orange-50 p-5 sm:flex-row sm:items-center">
                <div>
                  <h3 className="font-semibold text-[#172B4D]">
                    Every delivery makes a difference
                  </h3>
                  <p className="mt-1 text-sm text-slate-600">
                    Help ensure winter relief reaches the people who need it most.
                  </p>
                </div>

                <div className="flex items-center gap-2 text-sm font-semibold text-[#E98B45]">
                  <ShieldCheck size={20} />
                  WarmConnect Volunteer
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Delivery Details Modal */}
        {selectedDelivery && (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4">
            <div className="my-auto w-full max-w-xl rounded-2xl bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b px-6 py-5">
                <div>
                  <h2 className="text-xl font-bold text-[#172B4D]">
                    Delivery Details
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {selectedDelivery.id}
                  </p>
                </div>

                <button
                  onClick={() => setSelectedDelivery(null)}
                  aria-label="Close delivery details"
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                >
                  <X size={21} />
                </button>
              </div>

              <div className="space-y-5 p-6">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-500">Current Status</span>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${statusColor(
                      selectedDelivery.status
                    )}`}
                  >
                    {selectedDelivery.status}
                  </span>
                </div>

                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-sm text-slate-500">Resource</p>
                  <p className="mt-1 font-semibold text-[#172B4D]">
                    {selectedDelivery.item}
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    Quantity: {selectedDelivery.quantity} units
                  </p>
                </div>

                <div>
                  <p className="text-sm font-semibold text-[#172B4D]">
                    Collection Centre
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    {selectedDelivery.centre}
                  </p>
                  <p className="mt-2 flex items-start gap-2 text-sm text-slate-500">
                    <MapPin size={16} className="mt-0.5 shrink-0" />
                    {selectedDelivery.pickupLocation}
                  </p>
                </div>

                <div>
                  <p className="text-sm font-semibold text-[#172B4D]">
                    Delivery Destination
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    {selectedDelivery.shelter}
                  </p>
                  <p className="mt-2 flex items-start gap-2 text-sm text-slate-500">
                    <Navigation size={16} className="mt-0.5 shrink-0" />
                    {selectedDelivery.deliveryLocation}
                  </p>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-500">Priority</span>
                  <span
                    className={`text-sm font-semibold ${
                      selectedDelivery.urgency === "Urgent"
                        ? "text-red-600"
                        : "text-slate-600"
                    }`}
                  >
                    {selectedDelivery.urgency}
                  </span>
                </div>

                {selectedDelivery.status === "Available" && (
                  <button
                    onClick={() => claimDelivery(selectedDelivery.id)}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#E98B45] px-5 py-3 font-semibold text-white hover:bg-[#d77932]"
                  >
                    Claim Delivery
                    <ArrowRight size={18} />
                  </button>
                )}

                {nextAction(selectedDelivery.status) && (
                  <button
                    onClick={() =>
                      updateStatus(
                        selectedDelivery.id,
                        nextAction(selectedDelivery.status)!.next
                      )
                    }
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#E98B45] px-5 py-3 font-semibold text-white hover:bg-[#d77932]"
                  >
                    {nextAction(selectedDelivery.status)!.label}
                    <ArrowRight size={18} />
                  </button>
                )}

                {selectedDelivery.status === "Claimed" && (
                  <button
                    onClick={() => releaseDelivery(selectedDelivery.id)}
                    className="w-full rounded-lg border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Release Task
                  </button>
                )}

                {selectedDelivery.status === "Delivered" && (
                  <div className="flex items-center gap-2 rounded-lg bg-green-50 p-4 text-sm text-green-700">
                    <CheckCircle2 size={19} />
                    Delivery marked as complete.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </ProtectedRoute>
  );
}

function WarehouseIcon() {
  return <Package size={14} />;
}

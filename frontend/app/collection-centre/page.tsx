
"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  LayoutDashboard,
  Boxes,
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
  Warehouse,
  Search,
} from "lucide-react";

import ProtectedRoute from "../../components/auth/protected-route";
import { USER_ROLES } from "../../src/lib/auth/roles";

type StockCondition = "New" | "Good" | "Used";
type AllocationStatus = "Pending Approval" | "Approved" | "Dispatched";

type InventoryItem = {
  id: string;
  name: string;
  category: string;
  total: number;
  reserved: number;
  condition: StockCondition;
  location: string;
};

type Allocation = {
  id: string;
  shelter: string;
  item: string;
  quantity: number;
  urgency: "Normal" | "Urgent";
  status: AllocationStatus;
  date: string;
};

const initialInventory: InventoryItem[] = [
  {
    id: "INV-301",
    name: "Blankets",
    category: "Winter Bedding",
    total: 250,
    reserved: 50,
    condition: "Good",
    location: "Warehouse A",
  },
  {
    id: "INV-302",
    name: "Winter Jackets",
    category: "Clothing",
    total: 120,
    reserved: 30,
    condition: "New",
    location: "Warehouse A",
  },
  {
    id: "INV-303",
    name: "Warm Clothing",
    category: "Clothing",
    total: 85,
    reserved: 20,
    condition: "Good",
    location: "Warehouse B",
  },
  {
    id: "INV-304",
    name: "Socks",
    category: "Winter Accessories",
    total: 40,
    reserved: 10,
    condition: "New",
    location: "Warehouse B",
  },
  {
    id: "INV-305",
    name: "Gloves",
    category: "Winter Accessories",
    total: 15,
    reserved: 5,
    condition: "Good",
    location: "Warehouse A",
  },
];

const initialAllocations: Allocation[] = [
  {
    id: "AL-4001",
    shelter: "Hope Shelter",
    item: "Blankets",
    quantity: 25,
    urgency: "Urgent",
    status: "Approved",
    date: "17 Dec 2026",
  },
  {
    id: "AL-4002",
    shelter: "Community Care Centre",
    item: "Winter Jackets",
    quantity: 15,
    urgency: "Normal",
    status: "Pending Approval",
    date: "17 Dec 2026",
  },
  {
    id: "AL-4003",
    shelter: "Safe Haven",
    item: "Warm Clothing",
    quantity: 20,
    urgency: "Urgent",
    status: "Dispatched",
    date: "16 Dec 2026",
  },
];

export default function CollectionCentreDashboard() {
  const [inventory, setInventory] = useState(initialInventory);
  const [allocations, setAllocations] = useState(initialAllocations);
  const [showStockForm, setShowStockForm] = useState(false);
  const [showAllocationForm, setShowAllocationForm] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");

  const [stockName, setStockName] = useState("Blankets");
  const [stockCategory, setStockCategory] = useState("Winter Bedding");
  const [stockQuantity, setStockQuantity] = useState("50");
  const [stockCondition, setStockCondition] = useState<StockCondition>("New");
  const [stockLocation, setStockLocation] = useState("Warehouse A");

  const [shelter, setShelter] = useState("Hope Shelter");
  const [allocationItem, setAllocationItem] = useState("Blankets");
  const [allocationQuantity, setAllocationQuantity] = useState("10");
  const [allocationUrgency, setAllocationUrgency] =
    useState<"Normal" | "Urgent">("Normal");

  const totalStock = inventory.reduce((sum, item) => sum + item.total, 0);
  const reservedStock = inventory.reduce((sum, item) => sum + item.reserved, 0);
  const availableStock = totalStock - reservedStock;
  const lowStock = inventory.filter(
    (item) => item.total - item.reserved <= 20
  ).length;
  const pendingAllocations = allocations.filter(
    (item) => item.status === "Pending Approval"
  ).length;
  const activeAllocations = allocations.filter(
    (item) => item.status !== "Dispatched"
  ).length;

  const filteredInventory = inventory.filter((item) =>
    `${item.name} ${item.category} ${item.location}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  function addStock(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSuccess("");

    const quantity = Number(stockQuantity);

    if (!Number.isFinite(quantity) || quantity <= 0) {
      setSuccess("Please enter a valid stock quantity.");
      return;
    }

    const existing = inventory.find(
      (item) =>
        item.name.toLowerCase() === stockName.toLowerCase() &&
        item.condition === stockCondition &&
        item.location === stockLocation
    );

    if (existing) {
      setInventory((previous) =>
        previous.map((item) =>
          item.id === existing.id
            ? { ...item, total: item.total + quantity }
            : item
        )
      );
    } else {
      const newItem: InventoryItem = {
        id: `INV-${301 + inventory.length}`,
        name: stockName,
        category: stockCategory,
        total: quantity,
        reserved: 0,
        condition: stockCondition,
        location: stockLocation,
      };

      setInventory((previous) => [newItem, ...previous]);
    }

    setShowStockForm(false);
    setSuccess(`${quantity} units of ${stockName} added to prototype inventory.`);
    setStockQuantity("50");
  }

  function createAllocation(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSuccess("");

    const quantity = Number(allocationQuantity);

    const stock = inventory.find(
      (item) => item.name === allocationItem
    );

    if (!stock || quantity <= 0) {
      setSuccess("Please select an item and enter a valid quantity.");
      return;
    }

    const available = stock.total - stock.reserved;

    if (quantity > available) {
      setSuccess(`Only ${available} units of ${allocationItem} are currently available.`);
      return;
    }

    const newAllocation: Allocation = {
      id: `AL-${4001 + allocations.length}`,
      shelter,
      item: allocationItem,
      quantity,
      urgency: allocationUrgency,
      status: "Pending Approval",
      date: new Date().toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
    };

    setAllocations((previous) => [newAllocation, ...previous]);

    setInventory((previous) =>
      previous.map((item) =>
        item.name === allocationItem
          ? { ...item, reserved: item.reserved + quantity }
          : item
      )
    );

    setShowAllocationForm(false);
    setSuccess("Allocation proposal created and stock reserved in this prototype.");
    setAllocationQuantity("10");
  }

  function approveAllocation(id: string) {
    setAllocations((previous) =>
      previous.map((allocation) =>
        allocation.id === id
          ? { ...allocation, status: "Approved" }
          : allocation
      )
    );
    setSuccess(`${id} marked as approved in the prototype.`);
  }

  function statusStyle(status: AllocationStatus) {
    switch (status) {
      case "Approved":
        return "bg-blue-50 text-blue-700";
      case "Dispatched":
        return "bg-green-50 text-green-700";
      default:
        return "bg-amber-50 text-amber-700";
    }
  }

  return (
    <ProtectedRoute allowedRoles={[USER_ROLES.COLLECTION_CENTRE]}>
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
              <p className="text-xs text-slate-500">Winter Relief Network</p>
            </div>
          </div>

          <div className="px-4 py-6">
            <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Collection Centre
            </p>

            <nav className="space-y-1">
              <Link
                href="/collection-centre"
                className="flex items-center gap-3 rounded-lg bg-orange-50 px-3 py-3 font-semibold text-[#172B4D]"
              >
                <LayoutDashboard size={19} />
                Overview
              </Link>

              <a
                href="#inventory"
                className="flex items-center gap-3 rounded-lg px-3 py-3 text-slate-600 hover:bg-slate-100"
              >
                <Boxes size={19} />
                Inventory
              </a>

              <button
                onClick={() => {
                  setShowStockForm(true);
                  setMobileMenu(false);
                }}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-slate-600 hover:bg-slate-100"
              >
                <Plus size={19} />
                Add Stock
              </button>

              <a
                href="#allocations"
                className="flex items-center gap-3 rounded-lg px-3 py-3 text-slate-600 hover:bg-slate-100"
              >
                <ClipboardList size={19} />
                Allocations
              </a>
            </nav>
          </div>

          <div className="absolute bottom-0 w-full border-t p-4">
            <div className="mb-3 rounded-xl bg-slate-50 p-3">
              <p className="text-sm font-semibold text-[#172B4D]">
                Collection Centre
              </p>
              <p className="text-xs text-slate-500">Inventory Workspace</p>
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
              <p className="text-sm text-slate-500">Collection Centre Workspace</p>
              <h2 className="text-lg font-bold text-[#172B4D]">
                Inventory & Resource Operations
              </h2>
            </div>

            <button
              onClick={() => setShowStockForm(true)}
              className="flex items-center gap-2 rounded-lg bg-[#E98B45] px-5 py-3 font-semibold text-white hover:bg-[#d77932]"
            >
              <Plus size={18} />
              Add Stock
            </button>
          </header>

          <div className="mx-auto max-w-7xl space-y-8 p-5 md:p-8">
            {/* Welcome Banner */}
            <div className="flex flex-col justify-between gap-5 rounded-2xl bg-[#172B4D] p-7 text-white md:flex-row md:items-center">
              <div>
                <p className="text-sm text-slate-300">Supply & Resource Operations</p>
                <h1 className="mt-2 text-2xl font-bold md:text-3xl">
                  Collection Centre Dashboard
                </h1>
                <p className="mt-2 max-w-xl text-sm leading-6 text-slate-300">
                  Manage relief inventory, monitor shortages and coordinate
                  resource allocations to shelters.
                </p>
              </div>

              <button
                onClick={() => setShowStockForm(true)}
                className="flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#E98B45] px-5 py-3 font-semibold text-white hover:bg-[#d77932]"
              >
                <Plus size={18} />
                Add Inventory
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
                  <p className="text-sm text-slate-500">Total Stock</p>
                  <Package className="text-[#E98B45]" size={21} />
                </div>
                <p className="mt-4 text-3xl font-bold text-[#172B4D]">
                  {totalStock.toLocaleString()}
                </p>
                <p className="mt-2 text-xs text-slate-400">Units in inventory</p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-slate-500">Available Stock</p>
                  <Boxes className="text-green-500" size={21} />
                </div>
                <p className="mt-4 text-3xl font-bold text-[#172B4D]">
                  {availableStock.toLocaleString()}
                </p>
                <p className="mt-2 text-xs text-slate-400">Not currently reserved</p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-slate-500">Reserved Stock</p>
                  <Truck className="text-purple-500" size={21} />
                </div>
                <p className="mt-4 text-3xl font-bold text-[#172B4D]">
                  {reservedStock.toLocaleString()}
                </p>
                <p className="mt-2 text-xs text-slate-400">Held for allocations</p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-slate-500">Low Stock Items</p>
                  <AlertTriangle className="text-red-500" size={21} />
                </div>
                <p className="mt-4 text-3xl font-bold text-[#172B4D]">
                  {lowStock}
                </p>
                <p className="mt-2 text-xs text-slate-400">Need replenishment review</p>
              </div>
            </div>

            {/* Stock Alert */}
            <div className="flex gap-4 rounded-xl border border-red-100 bg-white p-6 shadow-sm">
              <div className="rounded-xl bg-red-50 p-3 text-red-600">
                <AlertTriangle size={24} />
              </div>
              <div>
                <h2 className="font-bold text-[#172B4D]">Inventory Alert</h2>
                <p className="mt-1 text-sm text-slate-500">
                  {lowStock > 0
                    ? `${lowStock} inventory items currently have 20 or fewer units available. Review replenishment needs.`
                    : "No inventory items currently meet the low-stock threshold."}
                </p>
              </div>
            </div>

            {/* Inventory Table */}
            <div
              id="inventory"
              className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
            >
              <div className="flex flex-col justify-between gap-4 border-b p-6 sm:flex-row sm:items-center">
                <div>
                  <h2 className="font-bold text-[#172B4D]">Inventory Management</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Track quantities, reservations and stock locations.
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
                    placeholder="Search inventory..."
                    className="rounded-lg border border-slate-200 py-2 pl-9 pr-4 text-sm outline-none focus:border-[#E98B45]"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-6 py-4">Inventory / Item</th>
                      <th className="px-6 py-4">Category</th>
                      <th className="px-6 py-4">Total</th>
                      <th className="px-6 py-4">Reserved</th>
                      <th className="px-6 py-4">Available</th>
                      <th className="px-6 py-4">Condition</th>
                      <th className="px-6 py-4">Location</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {filteredInventory.map((item) => {
                      const available = item.total - item.reserved;

                      return (
                        <tr key={item.id} className="hover:bg-slate-50">
                          <td className="px-6 py-4">
                            <p className="font-semibold text-[#172B4D]">{item.id}</p>
                            <p className="mt-1 text-slate-500">{item.name}</p>
                          </td>
                          <td className="px-6 py-4 text-slate-600">{item.category}</td>
                          <td className="px-6 py-4 text-slate-600">{item.total}</td>
                          <td className="px-6 py-4 text-slate-600">{item.reserved}</td>
                          <td className="px-6 py-4">
                            <span
                              className={`font-semibold ${
                                available <= 20 ? "text-red-600" : "text-green-700"
                              }`}
                            >
                              {available}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600">
                              {item.condition}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-slate-500">
                            <div className="flex items-center gap-2">
                              <Warehouse size={15} />
                              {item.location}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {filteredInventory.length === 0 && (
                <p className="p-8 text-center text-sm text-slate-500">
                  No inventory items match your search.
                </p>
              )}

              <div className="flex items-center justify-between border-t px-6 py-4 text-xs text-slate-400">
                <span>{filteredInventory.length} inventory items shown</span>
                <span>Prototype data · Local session only</span>
              </div>
            </div>

            {/* Allocations */}
            <div
              id="allocations"
              className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
            >
              <div className="flex flex-col justify-between gap-3 border-b p-6 sm:flex-row sm:items-center">
                <div>
                  <h2 className="font-bold text-[#172B4D]">Resource Allocations</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Review shelter requests and proposed stock allocations.
                  </p>
                </div>

                <button
                  onClick={() => setShowAllocationForm(true)}
                  className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-[#172B4D] hover:border-[#E98B45]"
                >
                  <Plus size={16} />
                  Propose Allocation
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[650px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-6 py-4">Allocation / Shelter</th>
                      <th className="px-6 py-4">Item</th>
                      <th className="px-6 py-4">Quantity</th>
                      <th className="px-6 py-4">Urgency</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4">Date</th>
                      <th className="px-6 py-4">Action</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {allocations.map((allocation) => (
                      <tr key={allocation.id} className="hover:bg-slate-50">
                        <td className="px-6 py-4">
                          <p className="font-semibold text-[#172B4D]">{allocation.id}</p>
                          <p className="mt-1 text-slate-500">{allocation.shelter}</p>
                        </td>
                        <td className="px-6 py-4 text-slate-600">{allocation.item}</td>
                        <td className="px-6 py-4 text-slate-600">{allocation.quantity}</td>
                        <td className="px-6 py-4">
                          {allocation.urgency === "Urgent" ? (
                            <span className="font-semibold text-red-600">Urgent</span>
                          ) : (
                            <span className="text-slate-500">Normal</span>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyle(
                              allocation.status
                            )}`}
                          >
                            {allocation.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-slate-500">{allocation.date}</td>
                        <td className="px-6 py-4">
                          {allocation.status === "Pending Approval" ? (
                            <button
                              onClick={() => approveAllocation(allocation.id)}
                              className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                            >
                              Approve
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between border-t px-6 py-4 text-xs text-slate-400">
                <span>{allocations.length} allocations</span>
                <span>{pendingAllocations} awaiting approval · {activeAllocations} active</span>
              </div>
            </div>

            {/* Responsible Stock Management */}
            <div className="flex gap-4 rounded-xl border border-orange-100 bg-orange-50 p-5">
              <ShieldCheck className="shrink-0 text-[#E98B45]" size={24} />
              <div>
                <h3 className="font-semibold text-[#172B4D]">
                  Accountable Inventory Management
                </h3>
                <p className="mt-1 text-sm leading-6 text-slate-600">
                  Keep stock quantities and condition accurate. Reserve resources
                  only for approved allocations and confirm actual quantities
                  before dispatch. Prototype actions currently update local state.
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Add Stock Modal */}
      {showStockForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4">
          <div className="my-auto w-full max-w-2xl rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b px-6 py-5">
              <div>
                <h2 className="text-xl font-bold text-[#172B4D]">Add Inventory Stock</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Record incoming winter relief resources.
                </p>
              </div>
              <button
                onClick={() => setShowStockForm(false)}
                aria-label="Close stock form"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={21} />
              </button>
            </div>

            <form onSubmit={addStock} className="space-y-5 p-6">
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium">Item name</label>
                  <select
                    value={stockName}
                    onChange={(e) => {
                      setStockName(e.target.value);
                      setStockCategory(
                        e.target.value === "Blankets"
                          ? "Winter Bedding"
                          : "Winter Relief"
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
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium">Category</label>
                  <input
                    value={stockCategory}
                    onChange={(e) => setStockCategory(e.target.value)}
                    required
                    className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-[#E98B45]"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium">Quantity received</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={stockQuantity}
                    onChange={(e) => setStockQuantity(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-[#E98B45]"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium">Condition</label>
                  <select
                    value={stockCondition}
                    onChange={(e) => setStockCondition(e.target.value as StockCondition)}
                    className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-[#E98B45]"
                  >
                    <option value="New">New</option>
                    <option value="Good">Good</option>
                    <option value="Used">Used</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-2 block text-sm font-medium">Storage location</label>
                  <select
                    value={stockLocation}
                    onChange={(e) => setStockLocation(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-[#E98B45]"
                  >
                    <option>Warehouse A</option>
                    <option>Warehouse B</option>
                    <option>Warehouse C</option>
                    <option>Distribution Area</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-col-reverse gap-3 border-t pt-5 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setShowStockForm(false)}
                  className="rounded-lg border border-slate-200 px-5 py-3 font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex items-center justify-center gap-2 rounded-lg bg-[#E98B45] px-5 py-3 font-semibold text-white hover:bg-[#d77932]"
                >
                  Add Stock
                  <ArrowRight size={18} />
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Propose Allocation Modal */}
      {showAllocationForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4">
          <div className="my-auto w-full max-w-xl rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b px-6 py-5">
              <div>
                <h2 className="text-xl font-bold text-[#172B4D]">Propose Allocation</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Reserve suitable stock for a shelter need.
                </p>
              </div>
              <button
                onClick={() => setShowAllocationForm(false)}
                aria-label="Close allocation form"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={21} />
              </button>
            </div>

            <form onSubmit={createAllocation} className="space-y-5 p-6">
              <div>
                <label className="mb-2 block text-sm font-medium">Shelter</label>
                <select
                  value={shelter}
                  onChange={(e) => setShelter(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-[#E98B45]"
                >
                  <option>Hope Shelter</option>
                  <option>Community Care Centre</option>
                  <option>Safe Haven</option>
                  <option>Winter Support Home</option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">Inventory item</label>
                <select
                  value={allocationItem}
                  onChange={(e) => setAllocationItem(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-[#E98B45]"
                >
                  {inventory.map((item) => (
                    <option key={item.id} value={item.name}>
                      {item.name} — {item.total - item.reserved} available
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">Quantity</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={allocationQuantity}
                  onChange={(e) => setAllocationQuantity(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-[#E98B45]"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">Priority</label>
                <select
                  value={allocationUrgency}
                  onChange={(e) => setAllocationUrgency(e.target.value as "Normal" | "Urgent")}
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-[#E98B45]"
                >
                  <option value="Normal">Normal</option>
                  <option value="Urgent">Urgent</option>
                </select>
              </div>

              <div className="rounded-lg bg-blue-50 p-4 text-sm text-blue-700">
                Available stock will be checked and reserved locally. This
                proposal will start as Pending Approval.
              </div>

              <div className="flex flex-col-reverse gap-3 border-t pt-5 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setShowAllocationForm(false)}
                  className="rounded-lg border border-slate-200 px-5 py-3 font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex items-center justify-center gap-2 rounded-lg bg-[#E98B45] px-5 py-3 font-semibold text-white hover:bg-[#d77932]"
                >
                  Propose Allocation
                  <ArrowRight size={18} />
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


"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  LayoutDashboard,
  FileText,
  Plus,
  MapPin,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Package,
  Users,
  LogOut,
  ArrowRight,
  X,
  Menu,
} from "lucide-react";

type ReportStatus = "Pending Review" | "Verified" | "Fulfilled";

type Report = {
  id: string;
  item: string;
  location: string;
  people: number;
  urgency: "Normal" | "Urgent";
  status: ReportStatus;
  date: string;
};

const initialReports: Report[] = [
  {
    id: "WC-1001",
    item: "Blankets",
    location: "Jamia Nagar, New Delhi",
    people: 12,
    urgency: "Urgent",
    status: "Verified",
    date: "17 Dec 2026",
  },
  {
    id: "WC-1002",
    item: "Winter Jackets",
    location: "Okhla, New Delhi",
    people: 8,
    urgency: "Normal",
    status: "Pending Review",
    date: "16 Dec 2026",
  },
  {
    id: "WC-1003",
    item: "Warm Clothing",
    location: "Batla House, New Delhi",
    people: 15,
    urgency: "Normal",
    status: "Fulfilled",
    date: "14 Dec 2026",
  },
];

export default function ReporterDashboard() {
  const [reports, setReports] = useState(initialReports);
  const [showForm, setShowForm] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [success, setSuccess] = useState("");

  const [item, setItem] = useState("Blankets");
  const [quantity, setQuantity] = useState("10");
  const [location, setLocation] = useState("");
  const [people, setPeople] = useState("5");
  const [urgency, setUrgency] = useState<"Normal" | "Urgent">("Normal");
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");

  const pendingCount = reports.filter(
    (report) => report.status === "Pending Review"
  ).length;

  const verifiedCount = reports.filter(
    (report) => report.status === "Verified"
  ).length;

  const fulfilledCount = reports.filter(
    (report) => report.status === "Fulfilled"
  ).length;

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSuccess("");

    if (urgency === "Urgent" && reason.trim().length < 5) {
      setSuccess("Please provide a reason for marking this report urgent.");
      return;
    }

    const newReport: Report = {
      id: `WC-${1004 + reports.length - initialReports.length}`,
      item: `${item} (${quantity})`,
      location,
      people: Number(people),
      urgency,
      status: "Pending Review",
      date: new Date().toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
    };

    setReports((previous) => [newReport, ...previous]);
    setShowForm(false);
    setSuccess("Your report has been added to this prototype dashboard.");

    setLocation("");
    setPeople("5");
    setQuantity("10");
    setUrgency("Normal");
    setReason("");
    setDetails("");
  }

  function statusStyle(status: ReportStatus) {
    if (status === "Verified") {
      return "bg-blue-50 text-blue-700";
    }

    if (status === "Fulfilled") {
      return "bg-green-50 text-green-700";
    }

    return "bg-amber-50 text-amber-700";
  }

  return (
    <main className="min-h-screen bg-[#F5F3EE] text-slate-800">
      {/* Mobile menu button */}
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
              Reporter Workspace
            </p>

            <nav className="space-y-1">
              <Link
                href="/reporter"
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
                className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-slate-600 transition hover:bg-slate-100"
              >
                <Plus size={19} />
                Report a Need
              </button>

              <a
                href="#my-reports"
                className="flex items-center gap-3 rounded-lg px-3 py-3 text-slate-600 transition hover:bg-slate-100"
              >
                <FileText size={19} />
                My Reports
              </a>
            </nav>
          </div>

          <div className="absolute bottom-0 w-full border-t p-4">
            <div className="mb-3 rounded-xl bg-slate-50 p-3">
              <p className="text-sm font-semibold text-[#172B4D]">Reporter</p>
              <p className="text-xs text-slate-500">Community Account</p>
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
              <p className="text-sm text-slate-500">Reporter Workspace</p>
              <h2 className="text-lg font-bold text-[#172B4D]">
                Overview Dashboard
              </h2>
            </div>

            <button
              onClick={() => setShowForm(true)}
              className="flex items-center gap-2 rounded-lg bg-[#E98B45] px-5 py-3 font-semibold text-white hover:bg-[#d77932]"
            >
              <Plus size={18} />
              Report a Need
            </button>
          </header>

          <div className="mx-auto max-w-7xl space-y-8 p-5 md:p-8">
            {/* Welcome */}
            <div className="flex flex-col justify-between gap-4 rounded-2xl bg-[#172B4D] p-7 text-white md:flex-row md:items-center">
              <div>
                <p className="text-sm text-slate-300">Community Reporting</p>
                <h1 className="mt-2 text-2xl font-bold md:text-3xl">
                  Welcome to WarmConnect
                </h1>
                <p className="mt-2 max-w-xl text-sm leading-6 text-slate-300">
                  Help connect people facing winter hardship with the
                  resources and support they need.
                </p>
              </div>

              <button
                onClick={() => setShowForm(true)}
                className="flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#E98B45] px-5 py-3 font-semibold text-white hover:bg-[#d77932]"
              >
                <Plus size={18} />
                Submit a Report
              </button>
            </div>

            {/* Success message */}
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
                  <p className="text-sm text-slate-500">Total Reports</p>
                  <FileText className="text-[#E98B45]" size={21} />
                </div>
                <p className="mt-4 text-3xl font-bold text-[#172B4D]">
                  {reports.length}
                </p>
                <p className="mt-2 text-xs text-slate-400">Submitted reports</p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-slate-500">Pending Review</p>
                  <Clock className="text-amber-500" size={21} />
                </div>
                <p className="mt-4 text-3xl font-bold text-[#172B4D]">
                  {pendingCount}
                </p>
                <p className="mt-2 text-xs text-slate-400">Awaiting verification</p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-slate-500">Verified</p>
                  <CheckCircle2 className="text-blue-500" size={21} />
                </div>
                <p className="mt-4 text-3xl font-bold text-[#172B4D]">
                  {verifiedCount}
                </p>
                <p className="mt-2 text-xs text-slate-400">Approved for action</p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-slate-500">Fulfilled</p>
                  <Package className="text-green-500" size={21} />
                </div>
                <p className="mt-4 text-3xl font-bold text-[#172B4D]">
                  {fulfilledCount}
                </p>
                <p className="mt-2 text-xs text-slate-400">Needs delivered</p>
              </div>
            </div>

            {/* Reports Table */}
            <div
              id="my-reports"
              className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
            >
              <div className="flex flex-col justify-between gap-3 border-b p-6 sm:flex-row sm:items-center">
                <div>
                  <h2 className="font-bold text-[#172B4D]">My Reports</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Track the progress of reported winter relief needs.
                  </p>
                </div>

                <button
                  onClick={() => setShowForm(true)}
                  className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-[#172B4D] hover:border-[#E98B45]"
                >
                  <Plus size={16} />
                  New Report
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-6 py-4">Report ID / Item</th>
                      <th className="px-6 py-4">Location</th>
                      <th className="px-6 py-4">People</th>
                      <th className="px-6 py-4">Urgency</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4">Date</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {reports.map((report) => (
                      <tr key={report.id} className="hover:bg-slate-50">
                        <td className="px-6 py-4">
                          <p className="font-semibold text-[#172B4D]">
                            {report.id}
                          </p>
                          <p className="mt-1 text-slate-500">{report.item}</p>
                        </td>

                        <td className="px-6 py-4 text-slate-600">
                          <div className="flex items-center gap-2">
                            <MapPin size={15} />
                            {report.location}
                          </div>
                        </td>

                        <td className="px-6 py-4 text-slate-600">
                          <div className="flex items-center gap-2">
                            <Users size={15} />
                            {report.people}
                          </div>
                        </td>

                        <td className="px-6 py-4">
                          {report.urgency === "Urgent" ? (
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
                              report.status
                            )}`}
                          >
                            {report.status}
                          </span>
                        </td>

                        <td className="px-6 py-4 text-slate-500">
                          {report.date}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between border-t px-6 py-4 text-xs text-slate-400">
                <span>Showing {reports.length} reports</span>
                <span>Prototype data · Local session only</span>
              </div>
            </div>

            {/* Info Card */}
            <div className="flex gap-4 rounded-xl border border-orange-100 bg-orange-50 p-5">
              <ShieldCheck className="shrink-0 text-[#E98B45]" size={24} />
              <div>
                <h3 className="font-semibold text-[#172B4D]">
                  Responsible Community Reporting
                </h3>
                <p className="mt-1 text-sm leading-6 text-slate-600">
                  Reports are intended to help relief teams identify genuine
                  needs. Avoid sharing sensitive personal information about
                  beneficiaries. Urgent reports should include a clear reason
                  for prioritization.
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* New Report Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4">
          <div className="my-auto w-full max-w-2xl rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b px-6 py-5">
              <div>
                <h2 className="text-xl font-bold text-[#172B4D]">
                  Report a Winter Relief Need
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Share details so relief teams can review the need.
                </p>
              </div>

              <button
                onClick={() => setShowForm(false)}
                aria-label="Close report form"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={21} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5 p-6">
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium">
                    Required item
                  </label>
                  <select
                    value={item}
                    onChange={(e) => setItem(e.target.value)}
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
                    Approximate location
                  </label>
                  <input
                    required
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Area, locality or landmark"
                    className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-[#E98B45]"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium">
                    Number of people affected
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={people}
                    onChange={(e) => setPeople(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-[#E98B45]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Urgency
                </label>
                <select
                  value={urgency}
                  onChange={(e) =>
                    setUrgency(e.target.value as "Normal" | "Urgent")
                  }
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-[#E98B45]"
                >
                  <option value="Normal">Normal</option>
                  <option value="Urgent">Urgent</option>
                </select>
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
                    placeholder="Explain why this need requires urgent attention"
                    rows={3}
                    className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-[#E98B45]"
                  />
                </div>
              )}

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Additional details (optional)
                </label>
                <textarea
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="Any relevant information about the need"
                  rows={3}
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-[#E98B45]"
                />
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
                  className="flex items-center justify-center gap-2 rounded-lg bg-[#E98B45] px-5 py-3 font-semibold text-white hover:bg-[#d77932]"
                >
                  Submit Report
                  <ArrowRight size={18} />
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}

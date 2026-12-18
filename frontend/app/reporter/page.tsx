
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  Eye,
  Pencil,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  X,
} from "lucide-react";

import ProtectedRoute from "../../components/auth/protected-route";
import { USER_ROLES } from "../../src/lib/auth/roles";
import DashboardShell from "@/components/layout/dashboard-shell";

import {
  createReport,
  getMyReports,
  getReport,
  updateReport,
  type AssistanceReport,
  type CreateReportPayload,
} from "@/services/reporter/reporter.service";

const urgencyStyles: Record<string, string> = {
  low: "bg-blue-50 text-blue-700",
  normal: "bg-slate-100 text-slate-700",
  high: "bg-orange-50 text-orange-700",
  critical: "bg-red-50 text-red-700",
};

const statusStyles: Record<string, string> = {
  pending: "bg-amber-50 text-amber-700",
  approved: "bg-emerald-50 text-emerald-700",
  rejected: "bg-red-50 text-red-700",
  resolved: "bg-blue-50 text-blue-700",
  completed: "bg-emerald-50 text-emerald-700",
};

const initialForm: CreateReportPayload = {
  category: "Food",
  description: "",
  location: "",
  urgency: "normal",
  contact_name: "",
  contact_phone: "",
};

function normalize(value: string) {
  return value.toLowerCase().trim();
}

function formatDate(value: string) {
  if (!value) return "Date unavailable";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getStatusStyle(status: string) {
  return (
    statusStyles[normalize(status)] ??
    "bg-slate-100 text-slate-700"
  );
}

function getUrgencyStyle(urgency: string) {
  return (
    urgencyStyles[normalize(urgency)] ??
    "bg-slate-100 text-slate-700"
  );
}

export default function ReporterPage() {
  const [reports, setReports] = useState<AssistanceReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedReport, setSelectedReport] = useState<AssistanceReport | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [editMode, setEditMode] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editForm, setEditForm] = useState<CreateReportPayload>(initialForm);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [form, setForm] = useState<CreateReportPayload>(initialForm);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadReports = useCallback(async (showRefresh = false) => {
    setError("");

    if (showRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const data = await getMyReports();
      setReports(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load assistance reports."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const filteredReports = useMemo(() => {
    return reports.filter((report) => {
      const matchesSearch =
        normalize(report.report_id).includes(normalize(search)) ||
        normalize(report.category).includes(normalize(search)) ||
        normalize(report.description).includes(normalize(search)) ||
        normalize(report.location).includes(normalize(search));

      const matchesStatus =
        statusFilter === "all" ||
        normalize(report.status) === normalize(statusFilter);

      return matchesSearch && matchesStatus;
    });
  }, [reports, search, statusFilter]);

  const pendingCount = reports.filter(
    (report) => normalize(report.status) === "pending"
  ).length;

  const resolvedCount = reports.filter((report) =>
    ["resolved", "completed"].includes(normalize(report.status))
  ).length;

  const criticalCount = reports.filter(
    (report) => normalize(report.urgency) === "critical"
  ).length;

  function updateField(
    field: keyof CreateReportPayload,
    value: string
  ) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (
      !form.category.trim() ||
      !form.description.trim() ||
      !form.location.trim()
    ) {
      setError("Please complete category, description and location.");
      return;
    }

    if (
      form.contact_phone.trim() &&
      !/^[0-9+\-\s()]{7,20}$/.test(form.contact_phone.trim())
    ) {
      setError("Please enter a valid contact phone number.");
      return;
    }

    setSubmitting(true);

    try {
      const created = await createReport({
        category: form.category.trim(),
        description: form.description.trim(),
        location: form.location.trim(),
        urgency: form.urgency,
        contact_name: form.contact_name.trim(),
        contact_phone: form.contact_phone.trim(),
      });

      setReports((current) => [created, ...current]);
      setForm(initialForm);
      setModalOpen(false);

      setSuccess(`Report ${created.report_id} submitted successfully.`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to submit the assistance report."
      );
    } finally {
      setSubmitting(false);
    }
  }


  async function openReportDetails(reportId: string) {
    setSelectedReport(null);
    setDetailError("");
    setEditMode(false);
    setDetailLoading(true);
    try {
      const report = await getReport(reportId);
      setSelectedReport(report);
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : "Unable to load report details.");
    } finally {
      setDetailLoading(false);
    }
  }

  function startEditing() {
    if (!selectedReport || normalize(selectedReport.status) !== "pending") return;
    setEditForm({
      category: selectedReport.category || "Food",
      description: selectedReport.description || "",
      location: selectedReport.location || "",
      urgency: selectedReport.urgency || "normal",
      contact_name: selectedReport.contact_name || "",
      contact_phone: selectedReport.contact_phone || "",
    });
    setDetailError("");
    setEditMode(true);
  }

  async function handleEditSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedReport || normalize(selectedReport.status) !== "pending") return;
    setDetailError("");

    if (!editForm.category.trim() || !editForm.description.trim() || !editForm.location.trim()) {
      setDetailError("Please complete category, description and location.");
      return;
    }
    if (editForm.contact_phone.trim() && !/^[0-9+\-\s()]{7,20}$/.test(editForm.contact_phone.trim())) {
      setDetailError("Please enter a valid contact phone number.");
      return;
    }

    setSavingEdit(true);
    try {
      const updated = await updateReport(selectedReport.report_id, {
        category: editForm.category.trim(),
        description: editForm.description.trim(),
        location: editForm.location.trim(),
        urgency: editForm.urgency,
        contact_name: editForm.contact_name.trim(),
        contact_phone: editForm.contact_phone.trim(),
      });
      setSelectedReport(updated);
      setReports((current) => current.map((report) => report.report_id === updated.report_id ? updated : report));
      setEditMode(false);
      setSuccess(`Report ${updated.report_id} updated successfully.`);
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : "Unable to update this report.");
    } finally {
      setSavingEdit(false);
    }
  }

  return (
    <ProtectedRoute allowedRoles={[USER_ROLES.REPORTER]}>
      <DashboardShell>
      <div className="space-y-8">
        {/* Page heading */}
        <section className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <div className="flex items-center gap-2 text-sm font-medium text-[#E98B45]">
              <ClipboardList size={16} />
              Reporter Workspace
            </div>

            <h1 className="mt-2 text-3xl font-bold text-[#172B4D]">
              Assistance Reports
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              Submit winter relief needs and track your reports.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setError("");
              setSuccess("");
              setModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#E98B45] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#D77832]"
          >
            <Plus size={18} />
            Submit Assistance Report
          </button>
        </section>

        {/* Feedback */}
        {success && (
          <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
            <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
            <p>{success}</p>
            <button
              type="button"
              onClick={() => setSuccess("")}
              className="ml-auto"
              aria-label="Dismiss success message"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {error && !modalOpen && (
          <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <p>{error}</p>
            <button
              type="button"
              onClick={() => setError("")}
              className="ml-auto"
              aria-label="Dismiss error message"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* KPI Cards */}
        <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-500">Total Reports</p>
              <ClipboardList className="text-[#E98B45]" size={20} />
            </div>
            <p className="mt-4 text-3xl font-bold text-[#172B4D]">
              {loading ? "—" : reports.length}
            </p>
            <p className="mt-2 text-xs text-slate-400">
              Your submitted reports
            </p>
          </div>

          <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-500">Pending</p>
              <Clock className="text-amber-500" size={20} />
            </div>
            <p className="mt-4 text-3xl font-bold text-[#172B4D]">
              {loading ? "—" : pendingCount}
            </p>
            <p className="mt-2 text-xs text-slate-400">
              Awaiting review
            </p>
          </div>

          <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-500">Resolved</p>
              <CheckCircle2 className="text-emerald-500" size={20} />
            </div>
            <p className="mt-4 text-3xl font-bold text-[#172B4D]">
              {loading ? "—" : resolvedCount}
            </p>
            <p className="mt-2 text-xs text-slate-400">
              Completed or resolved
            </p>
          </div>

          <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-500">Critical Needs</p>
              <ShieldAlert className="text-red-500" size={20} />
            </div>
            <p className="mt-4 text-3xl font-bold text-[#172B4D]">
              {loading ? "—" : criticalCount}
            </p>
            <p className="mt-2 text-xs text-slate-400">
              Marked critical urgency
            </p>
          </div>
        </section>

        {/* Report table */}
        <section className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-100 p-5 md:flex-row md:items-center">
            <div>
              <h2 className="text-lg font-bold text-[#172B4D]">
                My Reports
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Reports submitted from your account
              </p>
            </div>

            <button
              type="button"
              disabled={refreshing}
              onClick={() => loadReports(true)}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw
                size={16}
                className={refreshing ? "animate-spin" : ""}
              />
              Refresh
            </button>
          </div>

          <div className="flex flex-col gap-3 border-b border-slate-100 p-5 md:flex-row">
            <div className="relative flex-1">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search reports by ID, category, location..."
                className="w-full rounded-lg border border-slate-200 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[#E98B45]"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm text-slate-600 outline-none focus:border-[#E98B45]"
            >
              <option value="all">All statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="resolved">Resolved</option>
              <option value="completed">Completed</option>
            </select>
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center gap-3 p-16 text-slate-400">
              <RefreshCw size={25} className="animate-spin" />
              <p className="text-sm">Loading your reports...</p>
            </div>
          ) : filteredReports.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-16 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                <ClipboardList size={25} />
              </div>
              <h3 className="mt-4 font-semibold text-[#172B4D]">
                No reports found
              </h3>
              <p className="mt-2 max-w-sm text-sm text-slate-500">
                {reports.length === 0
                  ? "You haven't submitted any assistance reports yet."
                  : "Try changing your search or status filter."}
              </p>

              {reports.length === 0 && (
                <button
                  type="button"
                  onClick={() => setModalOpen(true)}
                  className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#E98B45] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#D77832]"
                >
                  <Plus size={16} />
                  Submit your first report
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-4">Report</th>
                    <th className="px-5 py-4">Category</th>
                    <th className="px-5 py-4">Location</th>
                    <th className="px-5 py-4">Urgency</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4">Submitted</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {filteredReports.map((report) => (
                    <tr
                      key={report.report_id}
                      className="cursor-pointer transition hover:bg-orange-50/50"
                      onClick={() => openReportDetails(report.report_id)}
                      title="Click to view report details"
                    >
                      <td className="px-5 py-4">
                        <p className="font-semibold text-[#172B4D]">
                          {report.report_id}
                        </p>
                        <p className="mt-1 max-w-xs truncate text-xs text-slate-500">
                          {report.description}
                        </p>
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            openReportDetails(report.report_id);
                          }}
                          className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#E98B45] hover:underline"
                        >
                          <Eye size={13} /> View details
                        </button>
                      </td>

                      <td className="px-5 py-4 text-sm text-slate-600">
                        {report.category}
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2 text-sm text-slate-600">
                          <MapPin size={15} className="shrink-0 text-slate-400" />
                          {report.location}
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${getUrgencyStyle(report.urgency)}`}
                        >
                          {report.urgency}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${getStatusStyle(report.status)}`}
                        >
                          {report.status}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-sm text-slate-500">
                        <div className="flex items-center gap-2">
                          <CalendarDays size={15} />
                          {formatDate(report.created_at)}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {!loading && filteredReports.length > 0 && (
            <div className="border-t border-slate-100 px-5 py-4 text-xs text-slate-500">
              Showing {filteredReports.length} of {reports.length} reports
            </div>
          )}
        </section>
      </div>

      {/* Report Details / Edit Modal */}
      {(detailLoading || detailError || selectedReport) && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-black/50 p-4">
          <div className="my-auto w-full max-w-2xl rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 p-6">
              <div>
                <h2 className="text-xl font-bold text-[#172B4D]">{editMode ? "Edit Assistance Report" : "Report Details"}</h2>
                <p className="mt-1 text-sm text-slate-500">{selectedReport?.report_id ?? "Loading report..."}</p>
              </div>
              <button type="button" onClick={() => { setSelectedReport(null); setDetailError(""); setEditMode(false); }} disabled={savingEdit} aria-label="Close report details" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><X size={20} /></button>
            </div>

            {detailLoading ? (
              <div className="flex items-center justify-center gap-3 p-12 text-slate-400"><RefreshCw size={22} className="animate-spin" /> Loading report details...</div>
            ) : detailError && !selectedReport ? (
              <div className="p-6"><div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{detailError}</div><button type="button" onClick={() => { setSelectedReport(null); setDetailError(""); }} className="mt-4 rounded-lg border border-slate-200 px-4 py-2 text-sm">Close</button></div>
            ) : selectedReport && editMode ? (
              <form onSubmit={handleEditSubmit} className="space-y-5 p-6">
                {detailError && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{detailError}</div>}
                <div className="grid gap-5 md:grid-cols-2">
                  <div><label htmlFor="edit-category" className="mb-2 block text-sm font-medium text-slate-700">Category *</label><select id="edit-category" value={editForm.category} onChange={(e) => setEditForm((f) => ({ ...f, category: e.target.value }))} required className="w-full rounded-lg border border-slate-200 px-4 py-3 text-sm outline-none focus:border-[#E98B45]"><option value="Food">Food</option><option value="Blankets">Blankets</option><option value="Clothing">Winter Clothing</option><option value="Shelter">Shelter</option><option value="Medical">Medical Assistance</option><option value="Other">Other</option></select></div>
                  <div><label htmlFor="edit-urgency" className="mb-2 block text-sm font-medium text-slate-700">Urgency *</label><select id="edit-urgency" value={editForm.urgency} onChange={(e) => setEditForm((f) => ({ ...f, urgency: e.target.value }))} required className="w-full rounded-lg border border-slate-200 px-4 py-3 text-sm outline-none focus:border-[#E98B45]"><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option><option value="critical">Critical</option></select></div>
                </div>
                <div><label htmlFor="edit-description" className="mb-2 block text-sm font-medium text-slate-700">Description *</label><textarea id="edit-description" value={editForm.description} onChange={(e) => setEditForm((f) => ({ ...f, description: e.target.value }))} required minLength={10} rows={4} className="w-full resize-y rounded-lg border border-slate-200 px-4 py-3 text-sm outline-none focus:border-[#E98B45]" /></div>
                <div><label htmlFor="edit-location" className="mb-2 block text-sm font-medium text-slate-700">Location *</label><input id="edit-location" value={editForm.location} onChange={(e) => setEditForm((f) => ({ ...f, location: e.target.value }))} required className="w-full rounded-lg border border-slate-200 px-4 py-3 text-sm outline-none focus:border-[#E98B45]" /></div>
                <div className="grid gap-5 md:grid-cols-2">
                  <div><label htmlFor="edit-contact-name" className="mb-2 block text-sm font-medium text-slate-700">Contact Name</label><input id="edit-contact-name" value={editForm.contact_name} onChange={(e) => setEditForm((f) => ({ ...f, contact_name: e.target.value }))} className="w-full rounded-lg border border-slate-200 px-4 py-3 text-sm outline-none focus:border-[#E98B45]" /></div>
                  <div><label htmlFor="edit-contact-phone" className="mb-2 block text-sm font-medium text-slate-700">Contact Phone</label><input id="edit-contact-phone" type="tel" value={editForm.contact_phone} onChange={(e) => setEditForm((f) => ({ ...f, contact_phone: e.target.value }))} className="w-full rounded-lg border border-slate-200 px-4 py-3 text-sm outline-none focus:border-[#E98B45]" /></div>
                </div>
                <div className="flex flex-col-reverse justify-end gap-3 border-t border-slate-100 pt-5 sm:flex-row">
                  <button type="button" disabled={savingEdit} onClick={() => setEditMode(false)} className="rounded-lg border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50">Cancel</button>
                  <button type="submit" disabled={savingEdit} className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#E98B45] px-5 py-3 text-sm font-semibold text-white hover:bg-[#D77832] disabled:opacity-60">{savingEdit ? <><RefreshCw size={16} className="animate-spin" /> Saving...</> : "Save Changes"}</button>
                </div>
              </form>
            ) : selectedReport ? (
              <div className="space-y-5 p-6">
                <div className="flex flex-wrap items-center gap-3"><span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${getStatusStyle(selectedReport.status)}`}>{selectedReport.status}</span><span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${getUrgencyStyle(selectedReport.urgency)}`}>{selectedReport.urgency} urgency</span><span className="text-sm text-slate-500">{formatDate(selectedReport.created_at)}</span></div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl bg-slate-50 p-4"><p className="text-xs font-semibold uppercase text-slate-500">Category</p><p className="mt-2 font-semibold text-[#172B4D]">{selectedReport.category || "Not provided"}</p></div>
                  <div className="rounded-xl bg-slate-50 p-4"><p className="text-xs font-semibold uppercase text-slate-500">Location</p><p className="mt-2 font-semibold text-[#172B4D]">{selectedReport.location || "Not provided"}</p></div>
                  <div className="rounded-xl bg-slate-50 p-4"><p className="text-xs font-semibold uppercase text-slate-500">Contact Name</p><p className="mt-2 font-semibold text-[#172B4D]">{selectedReport.contact_name || "Not provided"}</p></div>
                  <div className="rounded-xl bg-slate-50 p-4"><p className="text-xs font-semibold uppercase text-slate-500">Contact Phone</p><p className="mt-2 font-semibold text-[#172B4D]">{selectedReport.contact_phone || "Not provided"}</p></div>
                </div>
                <div className="rounded-xl border border-slate-100 p-4"><p className="text-xs font-semibold uppercase text-slate-500">Description</p><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{selectedReport.description || "No description"}</p></div>
                <div className="flex flex-col-reverse justify-end gap-3 border-t border-slate-100 pt-5 sm:flex-row"><button type="button" onClick={() => { setSelectedReport(null); setDetailError(""); }} className="rounded-lg border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50">Close</button>{normalize(selectedReport.status) === "pending" && <button type="button" onClick={startEditing} className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#E98B45] px-5 py-3 text-sm font-semibold text-white hover:bg-[#D77832]"><Pencil size={16} /> Edit Report</button>}</div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* Submit Report Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-black/50 p-4">
          <div className="my-auto w-full max-w-2xl rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 p-6">
              <div>
                <h2 className="text-xl font-bold text-[#172B4D]">
                  Submit Assistance Report
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Provide details about the assistance needed.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setModalOpen(false)}
                disabled={submitting}
                aria-label="Close report form"
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5 p-6">
              {error && (
                <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  <AlertCircle size={17} className="mt-0.5 shrink-0" />
                  <p>{error}</p>
                </div>
              )}

              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    Assistance Category *
                  </label>
                  <select
                    value={form.category}
                    onChange={(event) =>
                      updateField("category", event.target.value)
                    }
                    required
                    className="w-full rounded-lg border border-slate-200 px-4 py-3 text-sm outline-none focus:border-[#E98B45]"
                  >
                    <option value="Food">Food</option>
                    <option value="Blankets">Blankets</option>
                    <option value="Clothing">Winter Clothing</option>
                    <option value="Shelter">Shelter</option>
                    <option value="Medical">Medical Assistance</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    Urgency *
                  </label>
                  <select
                    value={form.urgency}
                    onChange={(event) =>
                      updateField("urgency", event.target.value)
                    }
                    required
                    className="w-full rounded-lg border border-slate-200 px-4 py-3 text-sm outline-none focus:border-[#E98B45]"
                  >
                    <option value="low">Low</option>
                    <option value="normal">Normal</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Description *
                </label>
                <textarea
                  value={form.description}
                  onChange={(event) =>
                    updateField("description", event.target.value)
                  }
                  required
                  minLength={10}
                  rows={4}
                  placeholder="Describe the assistance needed and relevant details..."
                  className="w-full resize-y rounded-lg border border-slate-200 px-4 py-3 text-sm outline-none focus:border-[#E98B45]"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Location *
                </label>
                <input
                  value={form.location}
                  onChange={(event) =>
                    updateField("location", event.target.value)
                  }
                  required
                  placeholder="Area, city, or delivery location"
                  className="w-full rounded-lg border border-slate-200 px-4 py-3 text-sm outline-none focus:border-[#E98B45]"
                />
              </div>

              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    Contact Name
                  </label>
                  <input
                    value={form.contact_name}
                    onChange={(event) =>
                      updateField("contact_name", event.target.value)
                    }
                    placeholder="Contact person"
                    className="w-full rounded-lg border border-slate-200 px-4 py-3 text-sm outline-none focus:border-[#E98B45]"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    Contact Phone
                  </label>
                  <input
                    type="tel"
                    value={form.contact_phone}
                    onChange={(event) =>
                      updateField("contact_phone", event.target.value)
                    }
                    placeholder="Phone number"
                    className="w-full rounded-lg border border-slate-200 px-4 py-3 text-sm outline-none focus:border-[#E98B45]"
                  />
                </div>
              </div>

              <div className="flex flex-col-reverse justify-end gap-3 border-t border-slate-100 pt-5 sm:flex-row">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#E98B45] px-5 py-3 text-sm font-semibold text-white hover:bg-[#D77832] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <RefreshCw size={16} className="animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    <>
                      Submit Report
                      <ArrowUpRight size={16} />
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      </DashboardShell>
    </ProtectedRoute>
  );
}

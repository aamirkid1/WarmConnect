
import {
  ClipboardList,
  Package,
  Truck,
  Users,
} from "lucide-react";

import AppSidebar from "./app-sidebar";
import AppHeader from "./app-header";
import StatCard from "../dashboard/stat-card";
import RecentActivity from "../dashboard/recent-activity";
import { BackendStatus } from "@/components/shared/backend-status";

export default function DashboardShell() {
  return (
    <div className="flex min-h-screen bg-[#F5F3EE]">
      <div className="hidden lg:block">
        <AppSidebar />
      </div>

      <main className="min-w-0 flex-1">
        <AppHeader />

        <div className="mx-auto max-w-[1600px] space-y-8 p-5 md:p-8">
  <div className="flex justify-end">
    <BackendStatus />
  </div>

  <section>
            <div className="mb-6">
              <h1 className="text-2xl font-bold text-[#172B4D]">
                Welcome to WarmConnect
              </h1>
              <p className="mt-2 text-sm text-slate-500">
                Monitor winter relief needs, resources and deliveries.
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                title="Active Requests"
                value="128"
                description="Demo data · Across all shelters"
                icon={ClipboardList}
              />
              <StatCard
                title="Available Inventory"
                value="2,450"
                description="Demo data · Items available"
                icon={Package}
              />
              <StatCard
                title="Active Deliveries"
                value="36"
                description="Demo data · Currently in transit"
                icon={Truck}
              />
              <StatCard
                title="Active Volunteers"
                value="84"
                description="Demo data · Registered volunteers"
                icon={Users}
              />
            </div>
          </section>

          <section className="grid gap-6 xl:grid-cols-[1fr_320px]">
            <RecentActivity />

            <div className="rounded-xl bg-[#172B4D] p-6 text-white shadow-sm">
              <p className="text-sm text-slate-300">Network status</p>
              <h3 className="mt-3 text-2xl font-bold">
                Operations Overview
              </h3>
              <p className="mt-3 text-sm leading-6 text-slate-300">
                The dashboard will provide a consolidated view of shelter
                shortages, collection centre stock and delivery progress.
              </p>

              <div className="mt-7 rounded-lg bg-white/10 p-4">
                <p className="text-xs text-slate-300">Platform stage</p>
                <p className="mt-1 font-semibold">Foundation setup</p>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}

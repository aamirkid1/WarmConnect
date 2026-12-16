
import { Bell, Search, Menu } from "lucide-react";

export default function AppHeader() {
  return (
    <header className="flex h-20 items-center justify-between border-b border-slate-200 bg-white px-5 md:px-8">
      <div className="flex items-center gap-3">
        <button
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
          aria-label="Open navigation"
        >
          <Menu size={21} />
        </button>

        <div>
          <p className="text-sm text-slate-500">Winter Relief Operations</p>
          <h2 className="text-lg font-semibold text-[#172B4D]">
            Operations Dashboard
          </h2>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <div className="hidden items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 sm:flex">
          <Search size={17} className="text-slate-400" />
          <input
            type="text"
            placeholder="Search..."
            className="w-36 bg-transparent text-sm outline-none"
          />
        </div>

        <button
          className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100"
          aria-label="Notifications"
        >
          <Bell size={20} />
          <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-[#E98B45]" />
        </button>

        <div className="hidden h-9 w-9 items-center justify-center rounded-full bg-[#FCE9D9] font-semibold text-[#A9571F] sm:flex">
          A
        </div>
      </div>
    </header>
  );
}


"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ShieldCheck,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowRight,
  UserPlus,
} from "lucide-react";

import {
  USER_ROLES,
  ROLE_LABELS,
  ROLE_DASHBOARDS,
  type UserRole,
} from "@/lib/auth/roles";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>(USER_ROLES.REPORTER);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");

    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }

    if (!password) {
      setError("Please enter your password.");
      return;
    }

    // Frontend demonstration only.
    // Real authentication will be integrated later.
    router.push(ROLE_DASHBOARDS[role]);
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F5F3EE] px-4 py-10">
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-xl">
        {/* Header */}
        <div className="bg-[#172B4D] px-8 py-8 text-white">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-white/10 p-3">
              <ShieldCheck size={28} />
            </div>

            <div>
              <h1 className="text-2xl font-bold">WarmConnect</h1>
              <p className="mt-1 text-sm text-slate-300">
                Winter relief, connected.
              </p>
            </div>
          </div>
        </div>

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="space-y-6 p-8">
          <div>
            <h2 className="text-xl font-semibold text-[#172B4D]">
              Welcome back
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              Sign in to continue coordinating winter relief.
            </p>
          </div>

          {/* Email */}
          <div>
            <label
              htmlFor="email"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Email address
            </label>

            <div className="relative">
              <Mail
                size={18}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
                placeholder="you@example.com"
                className="w-full rounded-lg border border-slate-300 py-3 pl-11 pr-4 outline-none transition focus:border-[#E98B45] focus:ring-2 focus:ring-orange-100"
              />
            </div>
          </div>

          {/* Password */}
          <div>
            <label
              htmlFor="password"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Password
            </label>

            <div className="relative">
              <LockKeyhole
                size={18}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                id="password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
                placeholder="Enter your password"
                className="w-full rounded-lg border border-slate-300 py-3 pl-11 pr-12 outline-none transition focus:border-[#E98B45] focus:ring-2 focus:ring-orange-100"
              />

              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#172B4D]"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          {/* Demo Role Selection */}
          <div>
            <label
              htmlFor="role"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Select role (frontend demo)
            </label>

            <select
              id="role"
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm outline-none transition focus:border-[#E98B45] focus:ring-2 focus:ring-orange-100"
            >
              {Object.values(USER_ROLES).map((userRole) => (
                <option key={userRole} value={userRole}>
                  {ROLE_LABELS[userRole]}
                </option>
              ))}
            </select>

            <p className="mt-2 text-xs text-slate-400">
              Temporary role selection for dashboard testing.
            </p>
          </div>

          {/* Error */}
          {error && (
            <div
              role="alert"
              className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          {/* Sign In */}
          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#E98B45] px-5 py-3 font-semibold text-white transition hover:bg-[#d77932]"
          >
            Sign In
            <ArrowRight size={18} />
          </button>

          {/* Registration */}
          <div className="border-t border-slate-100 pt-5">
            <p className="text-center text-sm text-slate-500">
              Don't have an account yet?
            </p>

            <Link
              href="/register"
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-5 py-3 font-semibold text-[#172B4D] transition hover:border-[#E98B45] hover:bg-orange-50"
            >
              <UserPlus size={18} />
              Create Account
            </Link>
          </div>

          <p className="text-center text-xs text-slate-400">
            WarmConnect · Need-first winter relief network
          </p>
        </form>
      </div>
    </main>
  );
}

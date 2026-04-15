"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

const AUTH_STORAGE_KEY = "sm_auth_role_v1";

function fakeLoginApi(identifier: string, password: string) {
  return new Promise<
    { ok: true; role: "user" | "admin" } | { ok: false; message?: string }
  >((resolve) => {
    window.setTimeout(() => {
      const trimmed = identifier.trim();
      if (trimmed === "AmnahZia" && password === "sleepy") {
        resolve({ ok: true, role: "user" });
        return;
      }
      if (trimmed === "admin" && password === "admin") {
        resolve({ ok: true, role: "admin" });
        return;
      }
      resolve({ ok: false, message: "Invalid credentials." });
    }, 500);
  });
}

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = useMemo(() => {
    return identifier.trim().length > 0 && password.length > 0 && !isSubmitting;
  }, [identifier, password, isSubmitting]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const res = await fakeLoginApi(identifier.trim(), password);
      if (!res.ok) {
        setError(res.message ?? "Login failed.");
        return;
      }
      localStorage.setItem(AUTH_STORAGE_KEY, res.role);
      router.push(res.role === "admin" ? "/admin" : "/submittal-maker");
      router.refresh();
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex flex-1 items-center justify-center bg-zinc-50 px-6 py-16 dark:bg-black">
      <div className="w-full max-w-md rounded-2xl border border-black/10 bg-white p-8 shadow-sm dark:border-white/15 dark:bg-zinc-950">
        <h1 className="text-2xl font-semibold tracking-tight">Login</h1>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          Enter your username or email and password to continue.
        </p>

        <form onSubmit={onSubmit} className="mt-8 space-y-4">
          <div className="space-y-1">
            <label
              htmlFor="identifier"
              className="text-sm font-medium text-zinc-800 dark:text-zinc-200"
            >
              Username or email
            </label>
            <input
              id="identifier"
              name="identifier"
              autoComplete="username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className="h-11 w-full rounded-xl border border-black/10 bg-transparent px-3 text-sm outline-none ring-0 placeholder:text-zinc-400 focus:border-black/20 dark:border-white/15 dark:focus:border-white/30"
              placeholder="AmnahZia"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="password"
              className="text-sm font-medium text-zinc-800 dark:text-zinc-200"
            >
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-11 w-full rounded-xl border border-black/10 bg-transparent px-3 text-sm outline-none ring-0 placeholder:text-zinc-400 focus:border-black/20 dark:border-white/15 dark:focus:border-white/30"
              placeholder="••••••••"
            />
          </div>

          {error ? (
            <div className="rounded-xl border border-red-500/20 bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-300">
              {error}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={!canSubmit}
            className="mt-2 inline-flex h-11 w-full items-center justify-center rounded-xl bg-black px-4 text-sm font-medium text-white transition-opacity disabled:opacity-40 dark:bg-white dark:text-black"
          >
            {isSubmitting ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </div>
    </div>
  );
}


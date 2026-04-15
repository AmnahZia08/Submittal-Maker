"use client";

import { useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

const AUTH_STORAGE_KEY = "sm_auth_role_v1";

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

function getSnapshot() {
  return localStorage.getItem(AUTH_STORAGE_KEY);
}

function getServerSnapshot() {
  return null;
}

export default function AdminPage() {
  const router = useRouter();
  const role = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const isChecking = role === null;
  const authedAdmin = role === "admin";

  useEffect(() => {
    if (!isChecking && !authedAdmin) {
      router.replace("/login");
    }
  }, [authedAdmin, isChecking, router]);

  if (isChecking || !authedAdmin) {
    return (
      <div className="flex flex-1 items-center justify-center bg-zinc-50 px-6 py-16 dark:bg-black">
        <div className="text-sm text-zinc-600 dark:text-zinc-400">
          Checking session…
        </div>
      </div>
    );
  }

  function logout() {
    localStorage.removeItem(AUTH_STORAGE_KEY);
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="flex flex-1 items-center justify-center bg-zinc-50 px-6 py-16 dark:bg-black">
      <div className="w-full max-w-3xl rounded-2xl border border-black/10 bg-white p-8 shadow-sm dark:border-white/15 dark:bg-zinc-950">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Admin</h1>
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
              Logged in as admin.
            </p>
          </div>

          <div className="flex gap-3">
            <Link
              href="/submittal-maker"
              className="inline-flex h-10 items-center justify-center rounded-xl border border-black/10 px-4 text-sm font-medium hover:bg-black/[.04] dark:border-white/15 dark:hover:bg-white/10"
            >
              Submittal Maker
            </Link>
            <button
              type="button"
              onClick={logout}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-black px-4 text-sm font-medium text-white dark:bg-white dark:text-black"
            >
              Log out
            </button>
          </div>
        </div>

        <div className="mt-8 rounded-2xl border border-black/10 bg-zinc-50 p-6 text-sm text-zinc-700 dark:border-white/15 dark:bg-black/30 dark:text-zinc-200">
          Admin dashboard placeholder.
        </div>
      </div>
    </div>
  );
}


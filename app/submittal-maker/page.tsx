"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

const AUTH_STORAGE_KEY = "sm_authed_v1";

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

export default function SubmittalMakerPage() {
  const router = useRouter();
  const authValue = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const authed = authValue === "true";
  const isChecking = authValue === null;

  const [form, setForm] = useState({
    project: "",
    employer: "",
    contractor: "",
    location: "",
    manufacturer: "",
    supplier: "",
    scopeOfWork: "",
  });

  useEffect(() => {
    if (!isChecking && !authed) {
      router.replace("/login");
    }
  }, [authed, isChecking, router]);

  if (isChecking || !authed) {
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
            <h1 className="text-2xl font-semibold tracking-tight">
              Submittal Maker
            </h1>
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
              You’re logged in. This is the placeholder for the submittal maker
              app.
            </p>
          </div>

          <div className="flex gap-3">
            <Link
              href="/"
              className="inline-flex h-10 items-center justify-center rounded-xl border border-black/10 px-4 text-sm font-medium hover:bg-black/[.04] dark:border-white/15 dark:hover:bg-white/10"
            >
              Home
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

        <form className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            label="Project"
            value={form.project}
            onChange={(v) => setForm((p) => ({ ...p, project: v }))}
          />
          <Field
            label="Employer"
            value={form.employer}
            onChange={(v) => setForm((p) => ({ ...p, employer: v }))}
          />
          <Field
            label="Contractor"
            value={form.contractor}
            onChange={(v) => setForm((p) => ({ ...p, contractor: v }))}
          />
          <Field
            label="Location"
            value={form.location}
            onChange={(v) => setForm((p) => ({ ...p, location: v }))}
          />
          <Field
            label="Manufacturer"
            value={form.manufacturer}
            onChange={(v) => setForm((p) => ({ ...p, manufacturer: v }))}
          />
          <Field
            label="Supplier"
            value={form.supplier}
            onChange={(v) => setForm((p) => ({ ...p, supplier: v }))}
          />

          <div className="sm:col-span-2 space-y-1">
            <label className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
              Scope of work
            </label>
            <textarea
              value={form.scopeOfWork}
              onChange={(e) =>
                setForm((p) => ({ ...p, scopeOfWork: e.target.value }))
              }
              rows={5}
              className="w-full resize-y rounded-xl border border-black/10 bg-transparent px-3 py-2 text-sm outline-none placeholder:text-zinc-400 focus:border-black/20 dark:border-white/15 dark:focus:border-white/30"
              placeholder="Describe the scope of work…"
            />
          </div>
        </form>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = label.toLowerCase().replaceAll(" ", "-");
  return (
    <div className="space-y-1">
      <label
        htmlFor={id}
        className="text-sm font-medium text-zinc-800 dark:text-zinc-200"
      >
        {label}
      </label>
      <input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 w-full rounded-xl border border-black/10 bg-transparent px-3 text-sm outline-none placeholder:text-zinc-400 focus:border-black/20 dark:border-white/15 dark:focus:border-white/30"
      />
    </div>
  );
}


"use client";

import { useEffect, useId, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { deleteFile, putFile } from "../lib/fileStore";
import { generateSubmittalPdf, type AttachmentRow } from "../lib/pdf/generateSubmittalPdf";

const AUTH_STORAGE_KEY = "sm_auth_role_v1";
const ATTACHMENTS_STORAGE_KEY = "sm_attachments_v1";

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
  const role = authValue;
  const isChecking = role === null;
  const authedUser = role === "user";

  const [attachments, setAttachments] = useState<AttachmentRow[]>(() => {
    try {
      const raw = localStorage.getItem(ATTACHMENTS_STORAGE_KEY);
      if (!raw) return [];
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];

      return parsed.flatMap((row: unknown) => {
        if (!row || typeof row !== "object") return [];
        const r = row as Record<string, unknown>;
        const id =
          typeof r.id === "string" && r.id.trim().length > 0
            ? r.id
            : crypto.randomUUID();
        const name = typeof r.name === "string" ? r.name : "";
        const status: AttachmentRow["status"] = r.status === "na" ? "na" : "attached";

        const storedFileName =
          typeof r.storedFileName === "string" ? r.storedFileName : undefined;
        const storedFileType =
          typeof r.storedFileType === "string" ? r.storedFileType : undefined;
        const storedFileSize =
          typeof r.storedFileSize === "number" ? r.storedFileSize : undefined;
        const storedFileLastModified =
          typeof r.storedFileLastModified === "number"
            ? r.storedFileLastModified
            : undefined;

        return [
          {
            id,
            name,
            status,
            storedFileName,
            storedFileType,
            storedFileSize,
            storedFileLastModified,
          } satisfies AttachmentRow,
        ];
      });
    } catch {
      return [];
    }
  });
  const [isAddingAttachment, setIsAddingAttachment] = useState(false);
  const [newAttachmentName, setNewAttachmentName] = useState("");
  const [newAttachmentAttached, setNewAttachmentAttached] = useState(true);
  const [newAttachmentFile, setNewAttachmentFile] = useState<File | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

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
    if (!isChecking && !authedUser) {
      router.replace("/login");
    }
  }, [authedUser, isChecking, router]);

  useEffect(() => {
    localStorage.setItem(ATTACHMENTS_STORAGE_KEY, JSON.stringify(attachments));
  }, [attachments]);

  const addFormCanSave = useMemo(() => {
    if (!newAttachmentName.trim()) return false;
    if (!newAttachmentAttached) return true;
    return !!newAttachmentFile;
  }, [newAttachmentAttached, newAttachmentFile, newAttachmentName]);

  if (isChecking || !authedUser) {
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

  async function saveNewAttachment() {
    const name = newAttachmentName.trim();
    if (!name) return;

    const id = crypto.randomUUID();
    if (newAttachmentAttached) {
      const file = newAttachmentFile;
      if (!file) return;
      await putFile(id, file);
      setAttachments((prev) => [
        ...prev,
        {
          id,
          name,
          status: "attached",
          storedFileName: file.name,
          storedFileType: file.type,
          storedFileSize: file.size,
          storedFileLastModified: file.lastModified,
        },
      ]);
    } else {
      setAttachments((prev) => [...prev, { id, name, status: "na" }]);
    }

    setIsAddingAttachment(false);
    setNewAttachmentName("");
    setNewAttachmentAttached(true);
    setNewAttachmentFile(null);
  }

  async function removeAttachment(id: string) {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
    await deleteFile(id);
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

        <div className="mt-10">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-base font-semibold tracking-tight">Attachments</h2>
            <button
              type="button"
              onClick={() => setIsAddingAttachment((v) => !v)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-black/10 text-lg leading-none hover:bg-black/[.04] dark:border-white/15 dark:hover:bg-white/10"
              aria-label="Add attachment"
              title="Add attachment"
            >
              +
            </button>
          </div>

          {isAddingAttachment ? (
            <AttachmentAddRow
              name={newAttachmentName}
              setName={setNewAttachmentName}
              attached={newAttachmentAttached}
              setAttached={(v) => {
                setNewAttachmentAttached(v);
                if (!v) setNewAttachmentFile(null);
              }}
              file={newAttachmentFile}
              setFile={setNewAttachmentFile}
              canSave={addFormCanSave}
              onSave={saveNewAttachment}
              onCancel={() => {
                setIsAddingAttachment(false);
                setNewAttachmentName("");
                setNewAttachmentAttached(true);
                setNewAttachmentFile(null);
              }}
            />
          ) : null}

          <div className="mt-4 space-y-2">
            {attachments.length === 0 ? (
              <div className="rounded-2xl border border-black/10 bg-zinc-50 p-4 text-sm text-zinc-600 dark:border-white/15 dark:bg-black/30 dark:text-zinc-300">
                Click the <span className="font-semibold">+</span> to add files.
              </div>
            ) : (
              attachments.map((row) => (
                <div
                  key={row.id}
                  className="flex flex-col gap-2 rounded-2xl border border-black/10 bg-white p-4 dark:border-white/15 dark:bg-zinc-950 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium">{row.name}</div>
                    <div className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                      {row.status === "na"
                        ? "NA"
                        : row.storedFileName
                          ? `Attached: ${row.storedFileName}`
                          : "Attached"}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeAttachment(row.id)}
                    className="inline-flex h-9 items-center justify-center rounded-xl border border-black/10 px-3 text-xs font-medium hover:bg-black/[.04] dark:border-white/15 dark:hover:bg-white/10"
                  >
                    Remove
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
          <button
            type="button"
            disabled={isGenerating}
            onClick={async () => {
              try {
                setIsGenerating(true);
                const bytes = await generateSubmittalPdf({ form, attachments });
                const buf = (bytes.buffer as ArrayBuffer).slice(
                  bytes.byteOffset,
                  bytes.byteOffset + bytes.byteLength,
                );
                const blob = new Blob([buf], { type: "application/pdf" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                const safeProject = (form.project || "submittal")
                  .trim()
                  .replaceAll(/[^a-z0-9-_]+/gi, "-")
                  .replaceAll(/-+/g, "-")
                  .replaceAll(/(^-|-$)/g, "");
                a.href = url;
                a.download = `${safeProject || "submittal"}.pdf`;
                document.body.appendChild(a);
                a.click();
                a.remove();
                window.setTimeout(() => URL.revokeObjectURL(url), 2000);
              } finally {
                setIsGenerating(false);
              }
            }}
            className="inline-flex h-11 items-center justify-center rounded-xl bg-black px-5 text-sm font-medium text-white transition-opacity disabled:opacity-40 dark:bg-white dark:text-black"
          >
            {isGenerating ? "Generating PDF…" : "Generate PDF"}
          </button>
        </div>
      </div>
    </div>
  );
}

function AttachmentAddRow({
  name,
  setName,
  attached,
  setAttached,
  file,
  setFile,
  canSave,
  onSave,
  onCancel,
}: {
  name: string;
  setName: (v: string) => void;
  attached: boolean;
  setAttached: (v: boolean) => void;
  file: File | null;
  setFile: (f: File | null) => void;
  canSave: boolean;
  onSave: () => void;
  onCancel: () => void;
}) {
  const fileInputId = useId();

  return (
    <div className="mt-4 rounded-2xl border border-black/10 bg-zinc-50 p-4 dark:border-white/15 dark:bg-black/30">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:items-end">
        <div className="sm:col-span-2 space-y-1">
          <label className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
            File name
          </label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-11 w-full rounded-xl border border-black/10 bg-transparent px-3 text-sm outline-none placeholder:text-zinc-400 focus:border-black/20 dark:border-white/15 dark:focus:border-white/30"
            placeholder="e.g. Product data sheet"
          />
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-black/10 bg-white px-3 py-3 text-sm dark:border-white/15 dark:bg-zinc-950">
          <input
            id={`${fileInputId}-attached`}
            type="checkbox"
            checked={attached}
            onChange={(e) => setAttached(e.target.checked)}
            className="h-4 w-4"
          />
          <label
            htmlFor={`${fileInputId}-attached`}
            className="select-none text-sm text-zinc-800 dark:text-zinc-200"
          >
            Attached (unchecked = NA)
          </label>
        </div>

        {attached ? (
          <div className="sm:col-span-3">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <label
                htmlFor={fileInputId}
                className="inline-flex h-10 cursor-pointer items-center justify-center rounded-xl bg-black px-4 text-sm font-medium text-white dark:bg-white dark:text-black"
              >
                Select file
              </label>
              <input
                id={fileInputId}
                type="file"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
              <div className="min-w-0 text-xs text-zinc-600 dark:text-zinc-400">
                {file ? (
                  <span className="truncate">{file.name}</span>
                ) : (
                  "No file selected"
                )}
              </div>
            </div>
          </div>
        ) : null}
      </div>

      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex h-10 items-center justify-center rounded-xl border border-black/10 px-4 text-sm font-medium hover:bg-black/[.04] dark:border-white/15 dark:hover:bg-white/10"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={!canSave}
          onClick={onSave}
          className="inline-flex h-10 items-center justify-center rounded-xl bg-black px-4 text-sm font-medium text-white transition-opacity disabled:opacity-40 dark:bg-white dark:text-black"
        >
          Add
        </button>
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


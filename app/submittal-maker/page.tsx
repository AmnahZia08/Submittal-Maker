"use client";

import { useEffect, useId, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PDFDocument } from "pdf-lib";
import { deleteFile, putFile } from "../lib/fileStore";
import {
  generateSubmittalPdf,
  type AttachmentRow,
  type ProjectDetailRow,
} from "../lib/pdf/generateSubmittalPdf";

const AUTH_STORAGE_KEY = "sm_auth_role_v1";
const ATTACHMENTS_STORAGE_KEY = "sm_attachments_v1";
const PROJECT_DETAILS_STORAGE_KEY = "sm_project_details_v1";

type ProjectDetailRowState = ProjectDetailRow & { id: string };

function newDetailRow(): ProjectDetailRowState {
  return { id: crypto.randomUUID(), label: "", value: "" };
}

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

async function mergePdfFiles(files: File[]): Promise<Uint8Array> {
  const out = await PDFDocument.create();
  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
    const indices = Array.from({ length: src.getPageCount() }, (_, idx) => idx);
    const pages = await out.copyPages(src, indices);
    pages.forEach((p) => out.addPage(p));
  }
  return await out.save();
}

async function mergeSelectedFiles(files: FileList): Promise<File | null> {
  const list = Array.from(files);
  if (list.length === 0) return null;
  if (list.length === 1) return list[0] ?? null;

  const pdfs = list.filter((f) => f.type === "application/pdf");
  if (pdfs.length !== list.length) {
    // If non-PDFs slip through, keep behavior predictable by falling back to the first file.
    return list[0] ?? null;
  }

  const mergedBytes = await mergePdfFiles(pdfs);
  const mergedBuf = mergedBytes.buffer.slice(
    mergedBytes.byteOffset,
    mergedBytes.byteOffset + mergedBytes.byteLength,
  ) as ArrayBuffer;
  const baseName = pdfs[0]?.name?.replace(/\.pdf$/i, "") || "merged";
  const mergedName = `${baseName}-merged-${pdfs.length}.pdf`;
  return new File([mergedBuf], mergedName, {
    type: "application/pdf",
    lastModified: Date.now(),
  });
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

  const [projectDetails, setProjectDetails] = useState<ProjectDetailRowState[]>(() => {
    try {
      const raw = localStorage.getItem(PROJECT_DETAILS_STORAGE_KEY);
      if (!raw) return [newDetailRow()];
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [newDetailRow()];

      const rows = parsed.flatMap((row: unknown) => {
        if (!row || typeof row !== "object") return [];
        const r = row as Record<string, unknown>;
        const id =
          typeof r.id === "string" && r.id.trim().length > 0 ? r.id : crypto.randomUUID();
        const label = typeof r.label === "string" ? r.label : "";
        const value = typeof r.value === "string" ? r.value : "";
        return [{ id, label, value } satisfies ProjectDetailRowState];
      });

      return rows.length > 0 ? rows : [newDetailRow()];
    } catch {
      return [newDetailRow()];
    }
  });

  useEffect(() => {
    if (!isChecking && !authedUser) {
      router.replace("/login");
    }
  }, [authedUser, isChecking, router]);

  useEffect(() => {
    localStorage.setItem(ATTACHMENTS_STORAGE_KEY, JSON.stringify(attachments));
  }, [attachments]);

  useEffect(() => {
    localStorage.setItem(PROJECT_DETAILS_STORAGE_KEY, JSON.stringify(projectDetails));
  }, [projectDetails]);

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
          </div>

          <div className="flex gap-3">
            <Link
              href="/custom-submittal"
              className="inline-flex h-10 items-center justify-center rounded-xl border border-black/10 px-4 text-sm font-medium hover:bg-black/[.04] dark:border-white/15 dark:hover:bg-white/10"
            >
              Custom Template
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

        <div className="mt-8">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-base font-semibold tracking-tight">Project details</h2>
            <button
              type="button"
              onClick={() => setProjectDetails((prev) => [...prev, newDetailRow()])}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-black/10 text-lg leading-none hover:bg-black/[.04] dark:border-white/15 dark:hover:bg-white/10"
              aria-label="Add project detail row"
              title="Add row"
            >
              +
            </button>
          </div>

          <div className="mt-4 space-y-3">
            {projectDetails.map((row) => (
              <div
                key={row.id}
                className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3"
              >
                <input
                  aria-label="Company name"
                  value={row.label}
                  onChange={(e) =>
                    setProjectDetails((prev) =>
                      prev.map((r) =>
                        r.id === row.id ? { ...r, label: e.target.value } : r,
                      ),
                    )
                  }
                  placeholder="Company Name"
                  className="h-11 w-full flex-1 rounded-xl border border-black/10 bg-transparent px-3 text-sm outline-none placeholder:text-zinc-400 focus:border-black/20 dark:border-white/15 dark:focus:border-white/30 sm:min-w-0 sm:max-w-[40%]"
                />
                <input
                  aria-label="Company value"
                  value={row.value}
                  onChange={(e) =>
                    setProjectDetails((prev) =>
                      prev.map((r) =>
                        r.id === row.id ? { ...r, value: e.target.value } : r,
                      ),
                    )
                  }
                  placeholder="Kangaroo Plastics"
                  className="h-11 w-full min-w-0 flex-1 rounded-xl border border-black/10 bg-transparent px-3 text-sm outline-none placeholder:text-zinc-400 focus:border-black/20 dark:border-white/15 dark:focus:border-white/30"
                />
                {projectDetails.length > 1 ? (
                  <button
                    type="button"
                    onClick={() =>
                      setProjectDetails((prev) => prev.filter((r) => r.id !== row.id))
                    }
                    className="inline-flex h-11 shrink-0 items-center justify-center rounded-xl border border-black/10 px-3 text-xs font-medium hover:bg-black/[.04] dark:border-white/15 dark:hover:bg-white/10 sm:h-11 sm:self-auto"
                  >
                    Remove
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        </div>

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
                const pdfRows: ProjectDetailRow[] = projectDetails.map(({ label, value }) => ({
                  label,
                  value,
                }));
                const bytes = await generateSubmittalPdf({
                  projectDetails: pdfRows,
                  attachments,
                });
                const buf = (bytes.buffer as ArrayBuffer).slice(
                  bytes.byteOffset,
                  bytes.byteOffset + bytes.byteLength,
                );
                const blob = new Blob([buf], { type: "application/pdf" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                const projectLabelRow = pdfRows.find(
                  (r) => r.label.trim().toLowerCase() === "project",
                );
                const nameSource =
                  projectLabelRow?.value.trim() ||
                  pdfRows.map((r) => r.value.trim()).find((v) => v.length > 0) ||
                  "submittal";
                const safeProject = nameSource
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
  const [isMerging, setIsMerging] = useState(false);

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
                accept="application/pdf"
                multiple
                onChange={async (e) => {
                  const files = e.target.files;
                  if (!files || files.length === 0) {
                    setFile(null);
                    return;
                  }
                  try {
                    if (files.length > 1) setIsMerging(true);
                    const merged = await mergeSelectedFiles(files);
                    setFile(merged);
                  } finally {
                    setIsMerging(false);
                  }
                }}
              />
              <div className="min-w-0 text-xs text-zinc-600 dark:text-zinc-400">
                {isMerging ? (
                  "Merging files…"
                ) : file ? (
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


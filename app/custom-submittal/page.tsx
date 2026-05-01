"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { PDFDocument } from "pdf-lib";

const ReactPdfDocument = dynamic(
  async () => {
    const mod = await import("react-pdf");
    return mod.Document;
  },
  { ssr: false },
);

const ReactPdfPage = dynamic(
  async () => {
    const mod = await import("react-pdf");
    return mod.Page;
  },
  { ssr: false },
);

let pdfWorkerConfigured = false;
async function ensurePdfWorker() {
  if (pdfWorkerConfigured) return;
  const { pdfjs } = await import("react-pdf");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.min.mjs",
    import.meta.url,
  ).toString();
  pdfWorkerConfigured = true;
}

type PageNode = {
  id: string;
  file: File;
  pageNumber: number; // 1-based
  sourceName: string;
};

async function getPdfPageCount(file: File): Promise<number> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  return doc.getPageCount();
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
  if (pdfs.length !== list.length) return list[0] ?? null;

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

function PdfThumb({ file, pageNumber }: { file: File; pageNumber: number }) {
  useEffect(() => {
    void ensurePdfWorker();
  }, []);

  return (
    <div className="rounded-xl border border-black/10 bg-white p-2 shadow-sm dark:border-white/15 dark:bg-zinc-950">
      <ReactPdfDocument
        file={file}
        loading={<div className="h-[180px] w-[130px] animate-pulse rounded-lg bg-black/5 dark:bg-white/10" />}
        error={
          <div className="h-[180px] w-[130px] rounded-lg bg-red-50 p-2 text-[11px] text-red-700 dark:bg-red-950/30 dark:text-red-200">
            Failed to render PDF.
          </div>
        }
      >
        <div className="flex min-h-[180px] w-[130px] items-center justify-center rounded-lg">
          <ReactPdfPage
            pageNumber={pageNumber}
            width={130}
            renderAnnotationLayer={false}
            renderTextLayer={false}
            loading={<div className="h-[180px] w-[130px] animate-pulse rounded-lg bg-black/5 dark:bg-white/10" />}
          />
        </div>
      </ReactPdfDocument>
      <div className="mt-2 truncate text-[11px] text-zinc-600 dark:text-zinc-400">
        Page {pageNumber}
      </div>
    </div>
  );
}

function InsertControl({
  onClick,
  disabled,
}: {
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <div className="mx-2 flex h-[210px] items-center justify-center">
      <div className="h-px flex-1 bg-black/15 dark:bg-white/15" />
      <button
        type="button"
        disabled={disabled}
        onClick={onClick}
        className="mx-2 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-black/15 bg-white text-lg leading-none shadow-sm hover:bg-black/[.03] disabled:opacity-40 dark:border-white/15 dark:bg-zinc-950 dark:hover:bg-white/10"
        aria-label="Insert PDF here"
        title="Insert PDF here"
      >
        +
      </button>
      <div className="h-px flex-1 bg-black/15 dark:bg-white/15" />
    </div>
  );
}

function UploadModal({
  open,
  title,
  subtitle,
  confirmText,
  busyText,
  isBusy,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  confirmText: string;
  busyText: string;
  isBusy: boolean;
  onClose: () => void;
  onConfirm: (files: FileList) => Promise<void>;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [pickedCount, setPickedCount] = useState(0);

  useEffect(() => {
    if (!open) {
      setPickedCount(0);
      if (inputRef.current) inputRef.current.value = "";
    }
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <div className="w-full max-w-lg rounded-2xl border border-black/10 bg-white p-6 shadow-xl dark:border-white/15 dark:bg-zinc-950">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-lg font-semibold tracking-tight">{title}</div>
            {subtitle ? (
              <div className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                {subtitle}
              </div>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-black/10 text-sm hover:bg-black/[.04] dark:border-white/15 dark:hover:bg-white/10"
            aria-label="Close"
          >
            ×
          </button>
        </div>

        <div className="mt-5">
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf"
            multiple
            className="block w-full text-sm file:mr-4 file:rounded-xl file:border-0 file:bg-black file:px-4 file:py-2 file:text-sm file:font-medium file:text-white hover:file:opacity-90 dark:file:bg-white dark:file:text-black"
            onChange={(e) => setPickedCount(e.target.files?.length ?? 0)}
          />
          <div className="mt-2 text-xs text-zinc-600 dark:text-zinc-400">
            {pickedCount > 0
              ? `${pickedCount} file${pickedCount === 1 ? "" : "s"} selected`
              : "Select one or more PDFs"}
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={isBusy}
            className="inline-flex h-10 items-center justify-center rounded-xl border border-black/10 px-4 text-sm font-medium hover:bg-black/[.04] disabled:opacity-40 dark:border-white/15 dark:hover:bg-white/10"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isBusy || pickedCount === 0}
            onClick={async () => {
              const files = inputRef.current?.files;
              if (!files || files.length === 0) return;
              await onConfirm(files);
            }}
            className="inline-flex h-10 items-center justify-center rounded-xl bg-black px-4 text-sm font-medium text-white transition-opacity disabled:opacity-40 dark:bg-white dark:text-black"
          >
            {isBusy ? busyText : confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function CustomSubmittalPage() {
  const [templateFile, setTemplateFile] = useState<File | null>(null);
  const [nodes, setNodes] = useState<PageNode[]>([]);
  const [isLoadingTemplate, setIsLoadingTemplate] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  const [insertModalOpen, setInsertModalOpen] = useState(false);
  const [insertAfterIndex, setInsertAfterIndex] = useState<number | null>(null);
  const [isInserting, setIsInserting] = useState(false);

  const canInsert = useMemo(() => nodes.length > 0 && !isLoadingTemplate, [nodes.length, isLoadingTemplate]);
  const canDownload = useMemo(
    () => nodes.length > 0 && !isLoadingTemplate && !isInserting && !isDownloading,
    [isDownloading, isInserting, isLoadingTemplate, nodes.length],
  );

  const loadTemplate = useCallback(async (file: File) => {
    setIsLoadingTemplate(true);
    try {
      const pageCount = await getPdfPageCount(file);
      const sourceName = file.name || "template.pdf";
      setTemplateFile(file);
      setNodes(
        Array.from({ length: pageCount }, (_, idx) => ({
          id: `${crypto.randomUUID()}-tpl-${idx + 1}`,
          file,
          pageNumber: idx + 1,
          sourceName,
        })),
      );
    } finally {
      setIsLoadingTemplate(false);
    }
  }, []);

  async function insertFilesAfterIndex(afterIdx: number, files: FileList) {
    setIsInserting(true);
    try {
      const merged = await mergeSelectedFiles(files);
      if (!merged) return;
      const pageCount = await getPdfPageCount(merged);
      const sourceName = merged.name || "attachment.pdf";
      const insertedNodes: PageNode[] = Array.from({ length: pageCount }, (_, idx) => ({
        id: `${crypto.randomUUID()}-ins-${idx + 1}`,
        file: merged,
        pageNumber: idx + 1,
        sourceName,
      }));

      setNodes((prev) => {
        const next = prev.slice();
        next.splice(afterIdx + 1, 0, ...insertedNodes);
        return next;
      });
    } finally {
      setIsInserting(false);
      setInsertModalOpen(false);
      setInsertAfterIndex(null);
    }
  }

  async function downloadCombinedPdf() {
    if (nodes.length === 0) return;
    setIsDownloading(true);
    try {
      const out = await PDFDocument.create();
      const loaded = new WeakMap<File, PDFDocument>();

      for (const n of nodes) {
        let src = loaded.get(n.file);
        if (!src) {
          const bytes = new Uint8Array(await n.file.arrayBuffer());
          src = await PDFDocument.load(bytes, { ignoreEncryption: true });
          loaded.set(n.file, src);
        }

        const srcIndex = n.pageNumber - 1;
        if (srcIndex < 0 || srcIndex >= src.getPageCount()) continue;
        const [page] = await out.copyPages(src, [srcIndex]);
        out.addPage(page);
      }

      const bytes = await out.save();
      const buf = (bytes.buffer as ArrayBuffer).slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
      const blob = new Blob([buf], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const baseName =
        templateFile?.name?.replace(/\.pdf$/i, "")?.trim() ||
        "custom-submittal";
      const safe = baseName
        .replaceAll(/[^a-z0-9-_]+/gi, "-")
        .replaceAll(/-+/g, "-")
        .replaceAll(/(^-|-$)/g, "");
      a.href = url;
      a.download = `${safe || "custom-submittal"}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    } finally {
      setIsDownloading(false);
    }
  }

  function deletePageAtIndex(idx: number) {
    setNodes((prev) => prev.filter((_, i) => i !== idx));
  }

  return (
    <div className="flex flex-1 items-center justify-center bg-zinc-50 px-6 py-16 dark:bg-black">
      <div className="w-full max-w-6xl rounded-2xl border border-black/10 bg-white p-8 shadow-sm dark:border-white/15 dark:bg-zinc-950">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Custom Submittal</h1>
            <div className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              Upload a template PDF.
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setTemplateFile(null);
              setNodes([]);
              setIsLoadingTemplate(false);
              setIsDownloading(false);
              setIsInserting(false);
              setInsertModalOpen(false);
              setInsertAfterIndex(null);
            }}
            className="inline-flex h-10 items-center justify-center rounded-xl border border-black/10 px-4 text-sm font-medium hover:bg-black/[.04] dark:border-white/15 dark:hover:bg-white/10"
          >
            Clear
          </button>
        </div>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
          <button
            type="button"
            disabled={!canDownload}
            onClick={downloadCombinedPdf}
            className="inline-flex h-11 items-center justify-center rounded-xl bg-black px-5 text-sm font-medium text-white transition-opacity disabled:opacity-40 dark:bg-white dark:text-black"
          >
            {isDownloading ? "Preparing download…" : "Download PDF"}
          </button>
        </div>

          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <input
              type="file"
              accept="application/pdf"
              className="block w-full text-sm file:mr-4 file:rounded-xl file:border-0 file:bg-black file:px-4 file:py-2 file:text-sm file:font-medium file:text-white hover:file:opacity-90 dark:file:bg-white dark:file:text-black"
              onChange={async (e) => {
                const file = e.target.files?.[0] ?? null;
                if (!file) return;
                await loadTemplate(file);
              }}
            />
            <div className="text-xs text-zinc-600 dark:text-zinc-400 sm:text-right">
              {isLoadingTemplate
                ? "Reading template…"
                : templateFile
                  ? `Loaded: ${templateFile.name}`
                  : ""}
            </div>
          </div>

        <div className="mt-8">
          <div className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
          </div>

          {nodes.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-black/10 bg-white p-6 text-sm text-zinc-600 dark:border-white/15 dark:bg-zinc-950 dark:text-zinc-300">
              Attach a template PDF to see page thumbnails.
            </div>
          ) : (
            <div className="mt-4 flex flex-wrap items-start">
              {nodes.map((n, idx) => (
                <div key={n.id} className="flex items-start">
                  <div className="flex flex-col">
                    <div className="group relative">
                      <PdfThumb file={n.file} pageNumber={n.pageNumber} />
                      <div className="pointer-events-none absolute inset-0 rounded-xl bg-black/0 transition-colors group-hover:bg-black/10 dark:group-hover:bg-black/30" />
                      <button
                        type="button"
                        onClick={() => deletePageAtIndex(idx)}
                        className="absolute right-2 top-2 hidden h-9 w-9 items-center justify-center rounded-full border border-black/15 bg-white text-xl leading-none shadow-sm hover:bg-black/[.03] group-hover:inline-flex dark:border-white/15 dark:bg-zinc-950 dark:hover:bg-white/10"
                        aria-label={`Remove page ${idx + 1}`}
                        title="Remove page"
                      >
                        −
                      </button>
                    </div>
                    <div className="mt-2 max-w-[150px] truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                      {n.sourceName}
                    </div>
                  </div>

                  <InsertControl
                    disabled={!canInsert}
                    onClick={() => {
                      setInsertAfterIndex(idx);
                      setInsertModalOpen(true);
                    }}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <UploadModal
        open={insertModalOpen}
        title="Insert PDF"
        subtitle="Upload one or multiple PDFs. If you select multiple files, they will be merged and inserted here."
        confirmText="Insert"
        busyText="Inserting…"
        isBusy={isInserting}
        onClose={() => {
          if (isInserting) return;
          setInsertModalOpen(false);
          setInsertAfterIndex(null);
        }}
        onConfirm={async (files) => {
          const idx = insertAfterIndex;
          if (idx === null) return;
          await insertFilesAfterIndex(idx, files);
        }}
      />
    </div>
  );
}


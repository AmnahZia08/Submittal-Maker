"use client";

import React from "react";
import {
  Document,
  Image as PdfImage,
  Page,
  StyleSheet,
  Text,
  View,
  pdf,
} from "@react-pdf/renderer";
import { PDFDocument } from "pdf-lib";
import { getFile } from "../fileStore";

type SubmittalForm = {
  project: string;
  employer: string;
  contractor: string;
  location: string;
  manufacturer: string;
  supplier: string;
  scopeOfWork: string;
};

export type AttachmentRow = {
  id: string;
  name: string;
  status: "attached" | "na";
  storedFileName?: string;
  storedFileType?: string;
  storedFileSize?: number;
  storedFileLastModified?: number;
};

const styles = StyleSheet.create({
  page: {
    paddingTop: 48,
    paddingBottom: 48,
    paddingHorizontal: 48,
    fontSize: 11,
    fontFamily: "Helvetica",
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 18,
  },
  title: {
    fontSize: 18,
    fontWeight: 700,
  },
  logo: {
    width: 110,
    height: 34,
    objectFit: "contain",
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: 700,
    marginTop: 18,
    marginBottom: 10,
  },
  table: {
    borderWidth: 1,
    borderColor: "#E4E4E7",
    borderRadius: 6,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#E4E4E7",
  },
  cellKey: {
    width: "30%",
    paddingVertical: 8,
    paddingHorizontal: 10,
    backgroundColor: "#FAFAFA",
    borderRightWidth: 1,
    borderRightColor: "#E4E4E7",
    fontWeight: 600,
  },
  cellValue: {
    width: "70%",
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  indexHeader: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#E4E4E7",
    backgroundColor: "#FAFAFA",
  },
  indexRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#E4E4E7",
  },
  indexCell: { paddingVertical: 7, paddingHorizontal: 8 },
  indexSno: { width: "8%" },
  indexDesc: { width: "52%" },
  indexYN: { width: "8%", textAlign: "center" as const },
  indexRemarks: { width: "16%" },
  centered: { textAlign: "center" as const },
  headingPageTitle: {
    fontSize: 22,
    fontWeight: 700,
    marginTop: 24,
  },
  headingSubtitle: {
    fontSize: 14,
    marginTop: 16,
  },
});

async function fetchLogoDataUrl(): Promise<string | null> {
  const candidates = [
    "/assets/logo.png",
    "/assets/logo.jpg",
    "/assets/logo.jpeg",
  ];

  for (const url of candidates) {
    try {
      const res = await fetch(url);
      if (!res.ok) continue;
      const blob = await res.blob();
      const dataUrl = await blobToDataUrl(blob);
      return dataUrl;
    } catch {
      // ignore
    }
  }
  return null;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function BaseSubmittalDoc({
  logoDataUrl,
  form,
  attachments,
}: {
  logoDataUrl: string | null;
  form: SubmittalForm;
  attachments: AttachmentRow[];
}) {
  const details: Array<[string, string]> = [
    ["Project", form.project],
    ["Employer", form.employer],
    ["Contractor", form.contractor],
    ["Location", form.location],
    ["Manufacturer", form.manufacturer],
    ["Supplier", form.supplier],
    ["Scope of work", form.scopeOfWork],
  ];

  return (
    <Document>
      {/* Page 1 */}
      <Page size="A4" style={styles.page}>
        <View style={styles.headerRow}>
          <Text style={styles.title}>Submittal</Text>
          {logoDataUrl ? (
            <PdfImage style={styles.logo} src={logoDataUrl} />
          ) : (
            <View />
          )}
        </View>

        <Text style={styles.sectionTitle}>Project details</Text>
        <View style={styles.table}>
          {details.map(([k, v], idx) => (
            <View
              key={k}
              style={idx === details.length - 1 ? { ...styles.row, borderBottomWidth: 0 } : styles.row}
            >
              <Text style={styles.cellKey}>{k}</Text>
              <Text style={styles.cellValue}>{v || "—"}</Text>
            </View>
          ))}
        </View>
      </Page>

      {/* Page 2 */}
      <Page size="A4" style={styles.page}>
        <Text style={styles.title}>Index</Text>
        <Text style={{ marginTop: 8, color: "#52525B", fontSize: 10 }}>
          Document list and attachment status
        </Text>

        <View style={[styles.table, { marginTop: 14 }]}>
          <View style={styles.indexHeader}>
            <Text style={[styles.indexCell, styles.indexSno]}>S.No</Text>
            <Text style={[styles.indexCell, styles.indexDesc]}>Description</Text>
            <Text style={[styles.indexCell, styles.indexYN]}>YES</Text>
            <Text style={[styles.indexCell, styles.indexYN]}>NO</Text>
            <Text style={[styles.indexCell, styles.indexYN]}>N/A</Text>
            <Text style={[styles.indexCell, styles.indexRemarks]}>Remarks</Text>
          </View>

          {attachments.length === 0 ? (
            <View style={[styles.indexRow, { borderBottomWidth: 0 }]}>
              <Text style={[styles.indexCell, { width: "100%", color: "#52525B" }]}>
                No attachments added.
              </Text>
            </View>
          ) : (
            attachments.map((a, i) => {
              const yes = a.status === "attached";
              const na = a.status === "na";
              return (
                <View
                  key={a.id}
                  style={
                    i === attachments.length - 1
                      ? { ...styles.indexRow, borderBottomWidth: 0 }
                      : styles.indexRow
                  }
                >
                  <Text style={[styles.indexCell, styles.indexSno]}>{i + 1}</Text>
                  <Text style={[styles.indexCell, styles.indexDesc]}>
                    {a.name || "—"}
                  </Text>
                  <Text style={[styles.indexCell, styles.indexYN]}>
                    {yes ? "✓" : ""}
                  </Text>
                  <Text style={[styles.indexCell, styles.indexYN]} />
                  <Text style={[styles.indexCell, styles.indexYN]}>
                    {na ? "✓" : ""}
                  </Text>
                  <Text style={[styles.indexCell, styles.indexRemarks]} />
                </View>
              );
            })
          )}
        </View>
      </Page>

      {/* Heading pages for each attachment */}
      {attachments.map((a) => (
        <Page key={a.id} size="A4" style={styles.page}>
          <Text style={styles.headingPageTitle}>{a.name || "Untitled"}</Text>
          {a.status === "na" ? (
            <Text style={styles.headingSubtitle}>(Not applicable)</Text>
          ) : null}
        </Page>
      ))}
    </Document>
  );
}

export async function generateSubmittalPdf({
  form,
  attachments,
}: {
  form: SubmittalForm;
  attachments: AttachmentRow[];
}): Promise<Uint8Array> {
  const logoDataUrl = await fetchLogoDataUrl();

  // 1) Render base pages (cover + index + headings) using react-pdf
  const baseBlob = await pdf(
    <BaseSubmittalDoc
      logoDataUrl={logoDataUrl}
      form={form}
      attachments={attachments}
    />,
  ).toBlob();

  const baseBytes = new Uint8Array(await baseBlob.arrayBuffer());
  const baseDoc = await PDFDocument.load(baseBytes);
  const outDoc = await PDFDocument.create();

  // Copy cover + index (first 2 pages)
  const basePages = await outDoc.copyPages(baseDoc, [0, 1].filter((i) => i < baseDoc.getPageCount()));
  basePages.forEach((p) => outDoc.addPage(p));

  // 2) For each attachment: add its heading page, then append its PDF pages if attached
  for (let i = 0; i < attachments.length; i++) {
    const headingPageIndex = 2 + i;
    if (headingPageIndex < baseDoc.getPageCount()) {
      const [heading] = await outDoc.copyPages(baseDoc, [headingPageIndex]);
      outDoc.addPage(heading);
    }

    const a = attachments[i];
    if (a.status !== "attached") continue;

    const file = await getFile(a.id);
    if (!file) continue;
    if (file.type !== "application/pdf") continue;

    const bytes = new Uint8Array(await file.arrayBuffer());
    const attachedDoc = await PDFDocument.load(bytes);
    const indices = Array.from({ length: attachedDoc.getPageCount() }, (_, idx) => idx);
    const pages = await outDoc.copyPages(attachedDoc, indices);
    pages.forEach((p) => outDoc.addPage(p));
  }

  return await outDoc.save();
}


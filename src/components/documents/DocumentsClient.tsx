"use client";

import React, { useState } from "react";
import {
  FileText,
  ShieldCheck,
  Download,
  Plus,
  Eye,
  CheckCircle2,
  Clock,
  Search,
  X,
  Upload,
  AlertTriangle,
  ExternalLink,
  Trash2,
  Filter,
  BadgeCheck,
  File,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

interface DocVisitor {
  id?: string;
  name: string;
  company?: string | null;
}

interface Doc {
  id: string;
  title: string;
  docType: string;
  fileUrl: string | null;
  fileSize?: number | null;
  mimeType?: string | null;
  sha256?: string | null;
  status?: string;
  expiryDate: Date | string | null;
  verified?: boolean;
  createdAt: Date | string;
  visitor: DocVisitor;
}

interface Props {
  initialDocs: Doc[];
  visitors?: { id: string; name: string; company: string | null }[];
}

const TYPE_COLORS: Record<string, string> = {
  NDA: "bg-primary/10 text-primary border-primary/30",
  ID_PROOF: "bg-info/10 text-info border-info/30",
  AGREEMENT: "bg-warning/10 text-warning border-warning/30",
  SAFETY_WAIVER: "bg-destructive/10 text-destructive border-destructive/30",
  INSURANCE: "bg-success/10 text-success border-success/30",
  OTHER: "bg-card/70 text-muted-foreground border-border",
};

const STATUS_COLORS: Record<string, string> = {
  VALID: "bg-success/10 text-success border-success/30",
  EXPIRING: "bg-warning/10 text-warning border-warning/30",
  EXPIRED: "bg-destructive/10 text-destructive border-destructive/30",
};

function formatFileSize(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(date: Date | string | null): string {
  if (!date) return "Permanent";
  const d = new Date(date);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function isExpiringSoon(date: Date | string | null, status?: string): boolean {
  if (status === "EXPIRING") return true;
  if (!date) return false;
  const d = new Date(date);
  const diff = d.getTime() - Date.now();
  return diff > 0 && diff < 30 * 24 * 60 * 60 * 1000;
}

function isExpired(date: Date | string | null, status?: string): boolean {
  if (status === "EXPIRED") return true;
  if (!date) return false;
  return new Date(date).getTime() < Date.now();
}

export function DocumentsClient({ initialDocs, visitors = [] }: Props) {
  const [docs, setDocs] = useState<Doc[]>(initialDocs);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState("ALL");

  // Inspect Modal
  const [showInspectModal, setShowInspectModal] = useState(false);
  const [inspectedDoc, setInspectedDoc] = useState<Doc | null>(null);

  // Upload Modal
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadForm, setUploadForm] = useState({
    title: "",
    docType: "NDA",
    visitorId: visitors[0]?.id || "",
    expiryDate: "",
    fileUrl: "",
  });

  // Premium Confirm Dialog
  const [deleteDialog, setDeleteDialog] = useState<{
    isOpen: boolean;
    docId: string;
    docTitle: string;
    loading: boolean;
  }>({
    isOpen: false,
    docId: "",
    docTitle: "",
    loading: false,
  });

  const handleInspect = (doc: Doc) => {
    setInspectedDoc(doc);
    setShowInspectModal(true);
  };

  const handleDownload = async (doc: Doc) => {
    try {
      const res = await fetch(`/api/documents/${doc.id}/download`);
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || "Failed to generate download URL");
      }
      const data = await res.json();
      if (data?.downloadUrl) {
        window.open(data.downloadUrl, "_blank");
      } else if (doc.fileUrl && doc.fileUrl !== "#") {
        window.open(doc.fileUrl, "_blank");
      } else {
        toast.info("Digital copy securely archived in Entrivo Cloud Vault.");
      }
    } catch (err: any) {
      toast.error(err.message || "Could not download document");
    }
  };

  const triggerDelete = (id: string, title: string) => {
    setDeleteDialog({
      isOpen: true,
      docId: id,
      docTitle: title,
      loading: false,
    });
  };

  const confirmDelete = async () => {
    setDeleteDialog((prev) => ({ ...prev, loading: true }));
    try {
      const res = await fetch(`/api/documents?id=${deleteDialog.docId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to remove document");
      }
      setDocs((prev) => prev.filter((d) => d.id !== deleteDialog.docId));
      toast.success(`Document "${deleteDialog.docTitle}" removed from vault.`);
      setDeleteDialog({ isOpen: false, docId: "", docTitle: "", loading: false });
    } catch (err: any) {
      toast.error(err.message || "Failed to remove document");
      setDeleteDialog((prev) => ({ ...prev, loading: false }));
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadForm.title.trim()) {
      toast.error("Please enter a document title");
      return;
    }

    setUploading(true);
    try {
      let res;
      if (uploadFile) {
        const formData = new FormData();
        formData.append("file", uploadFile);
        formData.append("title", uploadForm.title.trim());
        formData.append("docType", uploadForm.docType);
        formData.append("visitorId", uploadForm.visitorId);
        if (uploadForm.expiryDate) {
          formData.append("expiryDate", uploadForm.expiryDate);
        }
        res = await fetch("/api/documents", {
          method: "POST",
          body: formData,
        });
      } else {
        res = await fetch("/api/documents", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(uploadForm),
        });
      }

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");

      setDocs((prev) => [data.data, ...prev]);
      toast.success(`Document "${uploadForm.title}" uploaded and verified!`);
      setShowUploadModal(false);
      setUploadFile(null);
      setUploadForm({
        title: "",
        docType: "NDA",
        visitorId: visitors[0]?.id || "",
        expiryDate: "",
        fileUrl: "",
      });
    } catch (err: any) {
      toast.error(err.message || "Failed to save document");
    } finally {
      setUploading(false);
    }
  };

  // Filter
  const filtered = docs.filter((doc) => {
    const q = (search || "").toLowerCase();
    const matchSearch =
      (doc.title || "").toLowerCase().includes(q) ||
      (doc.visitor?.name || "").toLowerCase().includes(q) ||
      (doc.visitor?.company || "").toLowerCase().includes(q) ||
      (doc.docType || "").toLowerCase().includes(q);
    const matchType = filterType === "ALL" || doc.docType === filterType;
    const computedStatus =
      doc.status ||
      (isExpired(doc.expiryDate) ? "EXPIRED" : isExpiringSoon(doc.expiryDate) ? "EXPIRING" : "VALID");
    const matchStatus = filterStatus === "ALL" || computedStatus === filterStatus;
    return matchSearch && matchType && matchStatus;
  });

  const docTypes = ["ALL", "NDA", "ID_PROOF", "AGREEMENT", "SAFETY_WAIVER", "INSURANCE", "OTHER"];
  const docStatuses = ["ALL", "VALID", "EXPIRING", "EXPIRED"];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-black tracking-tight text-foreground">
              Document Vault
            </h1>
            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/30">
              {docs.length} Records
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Secure enterprise repository for digital NDAs, Government ID proofs, compliance waivers, and expiry monitoring.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowUploadModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary hover:bg-primary text-primary-foreground text-xs font-bold shadow-glow transition-all"
        >
          <Upload className="w-4 h-4" />
          Upload Document
        </button>
      </div>

      {/* Search & Filter Bar */}
      <div className="glass-card rounded-2xl border border-primary/30 p-4 flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search documents by title, visitor name, company..."
            className="w-full pl-10 pr-4 py-2 bg-card border border-border rounded-xl text-xs text-foreground placeholder-slate-500 focus:outline-none focus:border-primary/30 transition-colors"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Filter className="w-4 h-4 text-muted-foreground flex-shrink-0" />
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="px-3 py-2 bg-card border border-border rounded-xl text-xs text-muted-foreground focus:outline-none focus:border-primary/30"
          >
            {docTypes.map((t) => (
              <option key={t} value={t}>
                {t === "ALL" ? "All Types" : t.replace("_", " ")}
              </option>
            ))}
          </select>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-3 py-2 bg-card border border-border rounded-xl text-xs text-muted-foreground focus:outline-none focus:border-primary/30"
          >
            {docStatuses.map((s) => (
              <option key={s} value={s}>
                {s === "ALL" ? "All Statuses" : s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Stats Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Total Documents", value: docs.length, color: "text-primary", bg: "bg-primary/10 border-primary/30" },
          { label: "Verified", value: docs.filter((d) => d.verified !== false).length, color: "text-success", bg: "bg-success/10 border-success/30" },
          { label: "Expiring Soon", value: docs.filter((d) => isExpiringSoon(d.expiryDate)).length, color: "text-warning", bg: "bg-warning/10 border-warning/30" },
          { label: "Expired", value: docs.filter((d) => isExpired(d.expiryDate)).length, color: "text-destructive", bg: "bg-destructive/10 border-destructive/30" },
        ].map((stat) => (
          <div
            key={stat.label}
            className={`glass-card rounded-xl border p-3 ${stat.bg}`}
          >
            <p className="text-[11px] text-muted-foreground font-medium">{stat.label}</p>
            <p className={`text-2xl font-black mt-0.5 ${stat.color}`}>{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Documents Table */}
      <div className="glass-card rounded-2xl border border-primary/30 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-primary/10 text-primary border border-primary/30 flex items-center justify-center shadow-glow-sm">
              <File className="w-7 h-7" />
            </div>
            <div>
              <p className="text-sm font-bold text-foreground">No Vault Documents Stored Yet</p>
              <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
                {search ? `No results for "${search}"` : "Upload visitor documents such as signed NDAs, ID proofs, or safety certificates to verify campus compliance."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowUploadModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary hover:bg-primary text-primary-foreground text-xs font-bold transition-all shadow-glow"
            >
              <Plus className="w-4 h-4" />
              Upload First Document
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-card/80 border-b border-border text-muted-foreground font-semibold uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Document</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Visitor / Company</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Expiry</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filtered.map((doc) => {
                  const expiring = isExpiringSoon(doc.expiryDate, doc.status);
                  const expired = isExpired(doc.expiryDate, doc.status);
                  const computedStatus = expired ? "EXPIRED" : expiring ? "EXPIRING" : "VALID";

                  return (
                    <tr key={doc.id} className="hover:bg-card/40 transition-colors">
                      {/* Document Title */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary border border-primary/30 flex items-center justify-center flex-shrink-0">
                            <FileText className="w-4 h-4" />
                          </div>
                          <div>
                            <span className="font-bold text-foreground block">{doc.title}</span>
                            <span className="text-[10px] text-muted-foreground font-mono">
                              {formatFileSize(doc.fileSize)} {doc.mimeType ? `• ${doc.mimeType.split("/")[1]?.toUpperCase()}` : ""}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Type Badge */}
                      <td className="py-3.5 px-4">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase ${
                            TYPE_COLORS[doc.docType] || TYPE_COLORS.OTHER
                          }`}
                        >
                          {doc.docType.replace("_", " ")}
                        </span>
                      </td>

                      {/* Visitor */}
                      <td className="py-3.5 px-4">
                        <span className="font-semibold text-muted-foreground block">{doc.visitor.name}</span>
                        {doc.visitor.company && (
                          <span className="text-[11px] text-muted-foreground">{doc.visitor.company}</span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded border ${
                            STATUS_COLORS[computedStatus] || STATUS_COLORS.VALID
                          }`}
                        >
                          {computedStatus === "VALID" ? (
                            <BadgeCheck className="w-3.5 h-3.5" />
                          ) : computedStatus === "EXPIRING" ? (
                            <Clock className="w-3.5 h-3.5" />
                          ) : (
                            <AlertTriangle className="w-3.5 h-3.5" />
                          )}
                          {computedStatus}
                        </span>
                      </td>

                      {/* Expiry */}
                      <td className="py-3.5 px-4">
                        <span
                          className={`font-mono text-xs ${
                            expired
                              ? "text-destructive"
                              : expiring
                              ? "text-warning"
                              : "text-muted-foreground"
                          }`}
                        >
                          {formatDate(doc.expiryDate)}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleInspect(doc)}
                            className="px-2.5 py-1 text-xs rounded-lg bg-muted hover:bg-muted text-muted-foreground border border-border transition-colors flex items-center gap-1"
                          >
                            <Eye className="w-3 h-3" />
                            Inspect
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownload(doc)}
                            className="p-1.5 rounded-lg bg-card hover:bg-primary text-muted-foreground hover:text-primary border border-border transition-colors"
                            title="Download Signed Copy"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => triggerDelete(doc.id, doc.title)}
                            className="p-1.5 rounded-lg bg-card hover:bg-destructive text-muted-foreground hover:text-destructive border border-border hover:border-destructive/30 transition-colors"
                            title="Remove from Vault"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Upload Document Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 bg-foreground backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-card max-w-lg w-full rounded-2xl border border-primary/30 p-6 shadow-2xl relative animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between mb-5 pb-3 border-b border-border">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-primary text-primary flex items-center justify-center">
                  <Upload className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-foreground">Upload Visitor Document</h3>
                  <p className="text-xs text-muted-foreground">Save NDAs, ID verification, or safety agreements</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowUploadModal(false)}
                className="text-muted-foreground hover:text-foreground p-1 rounded-lg hover:bg-muted"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUploadSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-muted-foreground mb-1">
                  Document Title *
                </label>
                <input
                  type="text"
                  required
                  value={uploadForm.title}
                  onChange={(e) => setUploadForm({ ...uploadForm, title: e.target.value })}
                  placeholder="e.g. Non-Disclosure Agreement (NDA)"
                  className="w-full px-3 py-2 bg-card border border-border rounded-xl text-xs text-foreground placeholder-slate-500 focus:outline-none focus:border-primary/30"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-muted-foreground mb-1">
                    Document Type
                  </label>
                  <select
                    value={uploadForm.docType}
                    onChange={(e) => setUploadForm({ ...uploadForm, docType: e.target.value })}
                    className="w-full px-3 py-2 bg-card border border-border rounded-xl text-xs text-muted-foreground focus:outline-none focus:border-primary/30"
                  >
                    <option value="NDA">Non-Disclosure Agreement (NDA)</option>
                    <option value="ID_PROOF">Government Photo ID</option>
                    <option value="AGREEMENT">Service Agreement</option>
                    <option value="SAFETY_WAIVER">Safety Waiver</option>
                    <option value="INSURANCE">Insurance Certificate</option>
                    <option value="OTHER">Other Compliance Document</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-muted-foreground mb-1">
                    Linked Visitor
                  </label>
                  <select
                    value={uploadForm.visitorId}
                    onChange={(e) => setUploadForm({ ...uploadForm, visitorId: e.target.value })}
                    className="w-full px-3 py-2 bg-card border border-border rounded-xl text-xs text-muted-foreground focus:outline-none focus:border-primary/30"
                  >
                    {visitors.length > 0 ? (
                      visitors.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name} ({v.company || "Guest"})
                        </option>
                      ))
                    ) : (
                      <option value="">General Workplace Visitor</option>
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-muted-foreground mb-1">
                  Upload File (.PDF, .PNG, .JPG, .WEBP)
                </label>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp"
                  onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                  className="w-full px-3 py-2 bg-card border border-border rounded-xl text-xs text-muted-foreground file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-primary file:text-primary-foreground hover:file:bg-primary/100 cursor-pointer focus:outline-none focus:border-primary/30"
                />
                {uploadFile && (
                  <p className="text-[11px] text-success mt-1 flex items-center gap-1 font-mono">
                    <CheckCircle2 className="w-3 h-3" /> Selected: {uploadFile.name} ({formatFileSize(uploadFile.size)})
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-muted-foreground mb-1">
                  Validity Expiry Date (Optional)
                </label>
                <input
                  type="date"
                  value={uploadForm.expiryDate}
                  onChange={(e) => setUploadForm({ ...uploadForm, expiryDate: e.target.value })}
                  className="w-full px-3 py-2 bg-card border border-border rounded-xl text-xs text-muted-foreground focus:outline-none focus:border-primary/30"
                />
              </div>

              <div className="pt-3 border-t border-border flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowUploadModal(false)}
                  className="px-4 py-2 rounded-xl bg-card text-muted-foreground text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploading}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-primary hover:bg-primary text-primary-foreground font-bold text-xs shadow-glow disabled:opacity-50"
                >
                  {uploading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Save to Vault</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Inspect Modal */}
      {showInspectModal && inspectedDoc && (
        <div className="fixed inset-0 z-50 bg-foreground backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-card max-w-lg w-full rounded-2xl border border-primary/30 p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between mb-5 pb-3 border-b border-border">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary border border-primary/30 flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground">Document Inspection</h3>
                  <p className="text-[11px] text-muted-foreground">Entrivo Secure Vault Record</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowInspectModal(false)}
                className="text-muted-foreground hover:text-foreground p-1 rounded-lg hover:bg-muted"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              {[
                { label: "Document Title", value: inspectedDoc.title },
                { label: "Document Type", value: inspectedDoc.docType.replace("_", " ") },
                { label: "Visitor Name", value: inspectedDoc.visitor.name },
                { label: "Organization", value: inspectedDoc.visitor.company || "—" },
                { label: "Verification Status", value: inspectedDoc.verified !== false ? "Verified & Authenticated" : "Pending Verification" },
                {
                  label: "Document Health",
                  value: inspectedDoc.status || (isExpired(inspectedDoc.expiryDate) ? "EXPIRED" : isExpiringSoon(inspectedDoc.expiryDate) ? "EXPIRING" : "VALID"),
                },
                { label: "File Size", value: formatFileSize(inspectedDoc.fileSize) },
                { label: "MIME Type", value: inspectedDoc.mimeType || "application/pdf" },
                {
                  label: "SHA-256 Fingerprint",
                  value: inspectedDoc.sha256 ? `${inspectedDoc.sha256.slice(0, 16)}...` : "Vault Generated",
                },
                { label: "Valid Until", value: formatDate(inspectedDoc.expiryDate) },
                { label: "Uploaded On", value: formatDate(inspectedDoc.createdAt) },
              ].map(({ label, value }) => (
                <div key={label} className="flex items-start justify-between py-2 border-b border-border last:border-none">
                  <span className="text-xs text-muted-foreground font-medium w-36 flex-shrink-0">{label}</span>
                  <span className="text-xs font-semibold text-foreground text-right font-mono">{value}</span>
                </div>
              ))}
            </div>

            <div className="pt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => handleDownload(inspectedDoc)}
                className="px-4 py-2 rounded-xl bg-primary hover:bg-primary text-primary-foreground text-xs font-bold inline-flex items-center gap-1.5 shadow-glow"
              >
                <Download className="w-3.5 h-3.5" />
                Download Copy
              </button>
              <button
                type="button"
                onClick={() => setShowInspectModal(false)}
                className="px-4 py-2 rounded-xl bg-card hover:bg-muted text-muted-foreground text-xs font-semibold border border-border"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog (Zero Native Browser Confirm) */}
      <ConfirmDialog
        isOpen={deleteDialog.isOpen}
        onClose={() => setDeleteDialog({ isOpen: false, docId: "", docTitle: "", loading: false })}
        onConfirm={confirmDelete}
        title="Remove Document from Vault?"
        description={`Are you sure you want to permanently delete "${deleteDialog.docTitle}"? This compliance record will be removed from Entrivo Vault.`}
        confirmLabel="Delete Document"
        variant="danger"
        isLoading={deleteDialog.loading}
      />
    </div>
  );
}

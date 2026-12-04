"use client";

import React, { useState, useEffect } from "react";
import {
  Tablet,
  Plus,
  Trash2,
  Copy,
  CheckCircle2,
  AlertTriangle,
  KeyRound,
  RefreshCw,
  Clock,
  ShieldCheck,
  Check,
} from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { clearOfflineStorage } from "@/lib/offline-db";

interface KioskItem {
  id: string;
  name: string;
  isActive: boolean;
  isPaired: boolean;
  lastUsedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  hasPendingPairing: boolean;
}

export function KioskManager() {
  const [kiosks, setKiosks] = useState<KioskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [repairingId, setRepairingId] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [pairingModal, setPairingModal] = useState<{
    isOpen: boolean;
    name: string;
    code: string;
    expiresInMinutes: number;
  }>({
    isOpen: false,
    name: "",
    code: "",
    expiresInMinutes: 10,
  });
  const [copied, setCopied] = useState(false);
  const [revokeDialog, setRevokeDialog] = useState<{ isOpen: boolean; id: string; name: string }>({
    isOpen: false,
    id: "",
    name: "",
  });

  const fetchKiosks = async () => {
    try {
      const res = await fetch("/api/kiosk");
      const json = await res.json();
      if (json.success) {
        setKiosks(json.data);
      }
    } catch {
      toast.error("Failed to load kiosk terminals");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchKiosks();
  }, []);

  const handleCreateKiosk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;

    setCreating(true);
    try {
      const res = await fetch("/api/kiosk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newName.trim() }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.error || "Failed to create kiosk");
        return;
      }
      setShowCreateModal(false);
      setPairingModal({
        isOpen: true,
        name: json.data.name,
        code: json.data.pairingCode,
        expiresInMinutes: json.data.expiresInMinutes || 10,
      });
      setNewName("");
      void fetchKiosks();
      toast.success("Kiosk registered! Enter pairing code on the device.");
    } catch {
      toast.error("Failed to create kiosk");
    } finally {
      setCreating(false);
    }
  };

  const handleRepair = async (kiosk: KioskItem) => {
    setRepairingId(kiosk.id);
    try {
      const res = await fetch(`/api/kiosk/${kiosk.id}/repair`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.error || "Failed to generate pairing code");
        return;
      }
      setPairingModal({
        isOpen: true,
        name: kiosk.name,
        code: json.data.pairingCode,
        expiresInMinutes: json.data.expiresInMinutes || 10,
      });
      void fetchKiosks();
      toast.success("New pairing code generated!");
    } catch {
      toast.error("Failed to generate pairing code");
    } finally {
      setRepairingId(null);
    }
  };

  const handleRevoke = async () => {
    try {
      await clearOfflineStorage();
      const res = await fetch(`/api/kiosk/${revokeDialog.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (json.success) {
        toast.success(`Kiosk '${revokeDialog.name}' revoked`);
        void fetchKiosks();
      } else {
        toast.error(json.error || "Failed to revoke kiosk");
      }
    } catch {
      toast.error("Failed to revoke kiosk");
    } finally {
      setRevokeDialog({ isOpen: false, id: "", name: "" });
    }
  };

  const copyCode = () => {
    if (!pairingModal.code) return;
    void navigator.clipboard.writeText(pairingModal.code);
    setCopied(true);
    toast.success("Pairing code copied to clipboard");
    setTimeout(() => setCopied(false), 3000);
  };

  // Format code for clear display: "1234 - 5678"
  const formattedCode =
    pairingModal.code.length === 8
      ? `${pairingModal.code.slice(0, 4)} - ${pairingModal.code.slice(4)}`
      : pairingModal.code;

  return (
    <div className="glass-card rounded-2xl border border-primary/30 p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h3 className="text-base font-bold text-foreground flex items-center gap-2">
            <Tablet className="w-5 h-5 text-primary" />
            Lobby Tablet Kiosk Terminals
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            One-time hardware pairing with single-use 8-digit codes, rolling renewal, and tenant isolation.
          </p>
        </div>
        <button
          onClick={() => {
            setShowCreateModal(true);
          }}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-primary hover:bg-primary text-primary-foreground text-xs font-semibold shadow-glow-sm transition-all"
        >
          <Plus className="w-4 h-4" />
          Register New Kiosk
        </button>
      </div>

      {loading ? (
        <div className="py-8 flex justify-center items-center text-xs text-muted-foreground gap-2">
          <RefreshCw className="w-4 h-4 animate-spin text-primary" />
          Loading terminals...
        </div>
      ) : kiosks.length === 0 ? (
        <div className="py-10 text-center space-y-3">
          <Tablet className="w-10 h-10 text-muted-foreground mx-auto" />
          <p className="text-xs text-muted-foreground">No kiosks registered yet.</p>
          <p className="text-[11px] text-muted-foreground max-w-sm mx-auto">
            Pair an iPad or Android tablet at your lobby reception to allow self-service visitor check-in.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {kiosks.map((kiosk) => (
            <div
              key={kiosk.id}
              className="p-4 rounded-xl bg-card/60 border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                    !kiosk.isActive
                      ? "bg-destructive/10 border border-destructive/30 text-destructive"
                      : kiosk.isPaired
                      ? "bg-success/10 border border-success/30 text-success"
                      : "bg-warning/10 border border-warning/30 text-warning"
                  }`}
                >
                  <Tablet className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-foreground">{kiosk.name}</span>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                        !kiosk.isActive
                          ? "bg-destructive/100/10 text-destructive border border-destructive/30"
                          : kiosk.isPaired
                          ? "bg-success/100/10 text-success border border-success/30"
                          : "bg-warning/100/10 text-warning border border-warning/30"
                      }`}
                    >
                      {!kiosk.isActive
                        ? "Revoked"
                        : kiosk.isPaired
                        ? "Active & Paired"
                        : "Pending Pairing"}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    {kiosk.lastUsedAt
                      ? `Last active: ${new Date(kiosk.lastUsedAt).toLocaleString()}`
                      : "Never used yet"}
                    {kiosk.expiresAt && kiosk.isPaired && (
                      <span className="ml-2 text-muted-foreground">
                        &bull; Session expires: {new Date(kiosk.expiresAt).toLocaleDateString()}
                      </span>
                    )}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-center">
                <button
                  onClick={() => handleRepair(kiosk)}
                  disabled={repairingId === kiosk.id}
                  className="px-3 py-1.5 rounded-xl bg-card hover:bg-muted border border-border text-muted-foreground hover:text-foreground text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  title="Generate new 8-digit pairing code"
                >
                  <KeyRound className="w-3.5 h-3.5 text-primary" />
                  <span>{repairingId === kiosk.id ? "Generating..." : "Re-pair"}</span>
                </button>

                {kiosk.isActive && (
                  <button
                    onClick={() => setRevokeDialog({ isOpen: true, id: kiosk.id, name: kiosk.name })}
                    className="p-2 rounded-xl text-muted-foreground hover:text-destructive hover:bg-destructive border border-transparent hover:border-destructive/30 transition-colors"
                    title="Revoke Kiosk Device"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal: Register New Kiosk */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-foreground backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-card rounded-2xl border border-primary/30 max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-primary border border-primary/30 flex items-center justify-center text-primary">
                <Tablet className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-foreground">Register Lobby Kiosk</h4>
                <p className="text-[11px] text-muted-foreground">
                  Assign a friendly location name to this tablet.
                </p>
              </div>
            </div>

            <form onSubmit={handleCreateKiosk} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-muted-foreground mb-1">
                  Kiosk Name / Location *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Tower B - Main Reception iPad"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-card border border-border rounded-xl text-xs text-foreground placeholder-slate-600 focus:outline-none focus:border-primary/30"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-3.5 py-2 rounded-xl bg-card hover:bg-muted text-muted-foreground text-xs font-semibold border border-border"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-4 py-2 rounded-xl bg-primary hover:bg-primary text-primary-foreground text-xs font-semibold shadow-glow-sm flex items-center gap-2"
                >
                  {creating ? "Registering..." : "Generate Pairing Code"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Display 8-Digit Pairing Code ONCE */}
      {pairingModal.isOpen && (
        <div className="fixed inset-0 z-50 bg-foreground backdrop-blur-md flex items-center justify-center p-4">
          <div className="glass-card rounded-3xl border border-primary/30 max-w-md w-full p-8 space-y-6 text-center shadow-glow">
            <div className="w-14 h-14 rounded-2xl bg-primary/10 border border-primary/30 text-primary flex items-center justify-center mx-auto shadow-glow-sm">
              <KeyRound className="w-7 h-7" />
            </div>

            <div>
              <h4 className="text-xl font-black text-foreground">One-Time Pairing Code</h4>
              <p className="text-xs text-muted-foreground mt-1">
                For terminal <strong className="text-primary">{pairingModal.name}</strong>
              </p>
            </div>

            {/* Display code prominently */}
            <div className="p-5 rounded-2xl bg-card border-2 border-primary/30 space-y-2">
              <div className="font-mono text-3xl font-black tracking-widest text-foreground selection:bg-primary">
                {formattedCode}
              </div>
              <div className="flex items-center justify-center gap-1.5 text-[11px] text-warning">
                <Clock className="w-3.5 h-3.5" />
                <span>Expires in {pairingModal.expiresInMinutes} minutes &bull; Single-use only</span>
              </div>
            </div>

            <div className="text-xs text-muted-foreground leading-relaxed text-left bg-card/60 p-4 rounded-xl border border-border space-y-1">
              <p className="font-semibold text-muted-foreground">How to activate your tablet:</p>
              <ol className="list-decimal list-inside text-[11px] text-muted-foreground space-y-1">
                <li>Open the tablet browser to <code className="text-primary">/kiosk/pair</code></li>
                <li>Enter the 8-digit code shown above</li>
                <li>The terminal links immediately and begins rolling renewal</li>
              </ol>
            </div>

            <div className="flex gap-2">
              <button
                onClick={copyCode}
                className="flex-1 py-2.5 rounded-xl bg-muted hover:bg-muted text-muted-foreground text-xs font-semibold border border-border flex items-center justify-center gap-2 transition-all"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-success" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Copy Code</span>
                  </>
                )}
              </button>
              <button
                onClick={() => setPairingModal({ isOpen: false, name: "", code: "", expiresInMinutes: 10 })}
                className="flex-1 py-2.5 rounded-xl bg-primary hover:bg-primary text-primary-foreground text-xs font-bold shadow-glow-sm transition-all"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Revoke Confirmation Dialog */}
      <ConfirmDialog
        isOpen={revokeDialog.isOpen}
        title="Revoke Kiosk Terminal"
        description={`Are you sure you want to revoke '${revokeDialog.name}'? The tablet will immediately lose access and must be re-paired by an administrator.`}
        confirmText="Revoke Kiosk"
        variant="danger"
        onConfirm={handleRevoke}
        onClose={() => setRevokeDialog({ isOpen: false, id: "", name: "" })}
      />
    </div>
  );
}

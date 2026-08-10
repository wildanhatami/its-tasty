"use client";

import { useState, useCallback } from "react";
import {
  Database,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  RefreshCw,
  Loader2,
  Wrench,
  ShieldCheck,
} from "lucide-react";

interface DbStatus {
  key: string;
  label: string;
  envVar: string;
  id: string;
  ok: boolean;
  configured: boolean;
  error?: string;
  title?: string;
  propertyCount?: number;
  issues: string[];
}

interface DatabaseHealthProps {
  initialDatabases: DbStatus[];
  initialAllReady: boolean;
}

export default function DatabaseHealth({
  initialDatabases,
  initialAllReady,
}: DatabaseHealthProps) {
  const [databases, setDatabases] = useState<DbStatus[]>(initialDatabases);
  const [allReady, setAllReady] = useState(initialAllReady);
  const [loading, setLoading] = useState(false);
  const [fixing, setFixing] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  const showMessage = useCallback((type: "ok" | "error", text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 4000);
  }, []);

  const fetchHealth = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/database", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Gagal mengambil status database");
      setDatabases(data.databases);
      setAllReady(data.allReady);
    } catch (err) {
      showMessage("error", err instanceof Error ? err.message : "Gagal memuat status");
    } finally {
      setLoading(false);
    }
  }, [showMessage]);

  const handleFix = async () => {
    setFixing(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/database", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Gagal memperbaiki schema");
      const results = (data.results ?? []) as Array<{ result?: { changed?: boolean } }>;
      const changed = results.filter((r) => r.result?.changed).length;
      showMessage(
        "ok",
        changed === 0
          ? "Schema sudah rapi — tidak ada yang perlu diubah."
          : `${changed} database berhasil diperbaiki.`
      );
      await fetchHealth();
    } catch (err) {
      showMessage("error", err instanceof Error ? err.message : "Gagal memperbaiki schema");
    } finally {
      setFixing(false);
    }
  };

  return (
    <div className="space-y-5">
      {message && (
        <div
          className={`px-4 py-3 rounded-xl text-sm font-medium flex items-center gap-2 ${
            message.type === "ok" ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"
          }`}
        >
          {message.type === "ok" ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
          {message.text}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-brand-brown/8 p-4 md:p-5">
        <div className="flex items-center gap-3">
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center ${
              allReady ? "bg-green-50 text-green-600" : "bg-amber-50 text-amber-600"
            }`}
          >
            {allReady ? <ShieldCheck size={20} /> : <AlertTriangle size={20} />}
          </div>
          <div>
            <p className="font-serif font-bold text-brand-brown">
              {allReady ? "Semua database sehat" : "Perlu perbaikan schema"}
            </p>
            <p className="text-xs text-brand-gray mt-0.5">
              Status integrasi ke-4 database Notion (Produk, Users, Orders, Testimonials)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={fetchHealth}
            disabled={loading || fixing}
            className="flex items-center gap-1.5 text-sm font-semibold text-brand-brown bg-brand-light-cream hover:bg-brand-brown/10 px-4 py-2 rounded-lg transition-colors disabled:opacity-50"
          >
            {loading ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />}
            Segarkan
          </button>
          <button
            onClick={handleFix}
            disabled={fixing || loading || allReady}
            className="flex items-center gap-1.5 text-sm font-semibold text-white bg-brand-terracotta hover:bg-brand-terracotta-hover px-4 py-2 rounded-lg transition-colors disabled:opacity-50"
          >
            {fixing ? <Loader2 size={15} className="animate-spin" /> : <Wrench size={15} />}
            Perbaiki Schema
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {databases.map((db) => (
          <div
            key={db.key}
            className="bg-white rounded-2xl border border-brand-brown/8 p-5 space-y-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    db.ok
                      ? "bg-green-50 text-green-600"
                      : db.configured
                        ? "bg-amber-50 text-amber-600"
                        : "bg-brand-brown/5 text-brand-gray"
                  }`}
                >
                  <Database size={18} />
                </div>
                <div>
                  <h4 className="font-serif font-semibold text-brand-brown">{db.label}</h4>
                  <p className="text-[11px] text-brand-gray font-mono">{db.envVar}</p>
                </div>
              </div>

              {db.ok ? (
                <span className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-green-700 bg-green-50 px-2.5 py-1 rounded-full border border-green-200">
                  <CheckCircle2 size={12} /> Sehat
                </span>
              ) : db.configured ? (
                <span className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200">
                  <AlertTriangle size={12} /> Perlu Tindakan
                </span>
              ) : (
                <span className="text-[11px] font-bold uppercase tracking-wider text-brand-gray bg-brand-brown/5 px-2.5 py-1 rounded-full">
                  Belum Dikonfigurasi
                </span>
              )}
            </div>

            <div className="text-xs text-brand-gray space-y-1">
              <p>
                ID: <span className="font-mono text-brand-brown">{db.id || "-"}</span>
              </p>
              {db.title && <p>Nama: <strong className="text-brand-brown">{db.title}</strong></p>}
              {typeof db.propertyCount === "number" && (
                <p>Properti terdeteksi: <strong className="text-brand-brown">{db.propertyCount}</strong></p>
              )}
            </div>

            {!db.ok && (
              <div className="bg-brand-light-cream/60 rounded-xl p-3 space-y-1.5">
                {db.error && (
                  <p className="text-xs text-red-600 font-medium">{db.error}</p>
                )}
                {db.issues.map((issue, i) => (
                  <p key={i} className="text-xs text-brand-gray flex items-start gap-1.5">
                    <span className="text-amber-500 mt-0.5">•</span>
                    {issue}
                  </p>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
"use client";

import { useState, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  MessageSquareQuote,
  Plus,
  Star,
  Trash2,
  X,
  Upload,
  Loader2,
  Check,
  Eye,
  EyeOff,
} from "lucide-react";
import type { Testimonial } from "@/lib/notion";
import Image from "next/image";

interface TestimonialManagementProps {
  initialTestimonials: Testimonial[];
}

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error ?? "Terjadi kesalahan");
  }
  return data;
}

export default function TestimonialManagement({
  initialTestimonials,
}: TestimonialManagementProps) {
  const [items, setItems] = useState<Testimonial[]>(initialTestimonials);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<Testimonial | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  // Form create
  const [name, setName] = useState("");
  const [review, setReview] = useState("");
  const [product, setProduct] = useState("");
  const [rating, setRating] = useState(5);
  const [isActive, setIsActive] = useState(true);
  const [avatar, setAvatar] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const showMessage = useCallback((type: "ok" | "error", text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 4000);
  }, []);

  const refresh = async () => {
    const data = await api<{ testimonials: Testimonial[] }>("/api/admin/testimonials");
    setItems(data.testimonials);
  };

  const openCreate = () => {
    setName("");
    setReview("");
    setProduct("");
    setRating(5);
    setIsActive(true);
    setAvatar(null);
    setAvatarPreview(null);
    setCreating(true);
  };

  const saveCreate = async () => {
    if (!name.trim()) {
      showMessage("error", "Nama wajib diisi");
      return;
    }
    setBusy(true);
    try {
      const formData = new FormData();
      formData.append("name", name.trim());
      if (review.trim()) formData.append("review", review.trim());
      if (product.trim()) formData.append("product", product.trim());
      formData.append("rating", String(rating));
      formData.append("isActive", String(isActive));
      if (avatar) formData.append("avatar", avatar);

      await api("/api/admin/testimonials", { method: "POST", body: formData });
      await refresh();
      setCreating(false);
      showMessage("ok", "Testimoni baru berhasil ditambahkan.");
    } catch (error) {
      showMessage("error", error instanceof Error ? error.message : "Gagal menambahkan testimoni");
    } finally {
      setBusy(false);
    }
  };

  const toggleActive = async (t: Testimonial) => {
    setBusy(true);
    try {
      const next = !t.isActive;
      await api(`/api/admin/testimonials/${t.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: next }),
      });
      setItems((prev) => prev.map((x) => (x.id === t.id ? { ...x, isActive: next } : x)));
      showMessage("ok", next ? `Testimoni "${t.name}" tampil di halaman publik.` : `Testimoni "${t.name}" disembunyikan.`);
    } catch (error) {
      showMessage("error", error instanceof Error ? error.message : "Gagal mengubah visibilitas");
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await api(`/api/admin/testimonials/${deleting.id}`, { method: "DELETE" });
      setItems((prev) => prev.filter((x) => x.id !== deleting.id));
      setDeleting(null);
      showMessage("ok", `Testimoni "${deleting.name}" dihapus.`);
    } catch (error) {
      showMessage("error", error instanceof Error ? error.message : "Gagal menghapus testimoni");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {message && (
        <div
          className={`flex items-center gap-2 text-sm px-4 py-3 rounded-xl ${
            message.type === "ok" ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"
          }`}
        >
          {message.type === "ok" ? <Check size={16} /> : <X size={16} />}
          {message.text}
        </div>
      )}

      <div className="flex items-center justify-between">
        <h3 className="font-serif text-lg font-semibold text-brand-brown">
          Daftar Testimoni ({items.length})
        </h3>
        <button
          onClick={openCreate}
          disabled={busy}
          className="flex items-center gap-1.5 text-sm font-semibold text-white bg-brand-terracotta hover:bg-brand-terracotta-hover transition-colors disabled:opacity-50 px-4 py-2 rounded-lg"
        >
          <Plus size={15} />
          Tambah Testimoni
        </button>
      </div>

      {items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-brand-brown/8 p-12 text-center text-brand-gray space-y-3">
          <div className="w-12 h-12 mx-auto rounded-full bg-brand-light-cream flex items-center justify-center text-brand-brown/40">
            <MessageSquareQuote size={22} />
          </div>
          <p className="font-medium text-brand-brown">Belum ada testimoni</p>
          <p className="text-xs text-brand-gray">Tambahkan testimoni atau buat di database Notion Testimonials.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((t) => (
            <div
              key={t.id}
              className="bg-white rounded-2xl border border-brand-brown/8 p-4 md:p-5 flex flex-col md:flex-row md:items-start gap-4"
            >
              {/* Avatar */}
              <div className="shrink-0">
                {t.avatar ? (
                  <Image
                    src={t.avatar}
                    alt={t.name}
                    width={56}
                    height={56}
                    className="rounded-full object-cover bg-brand-brown/5"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-full bg-brand-light-cream flex items-center justify-center text-brand-terracotta font-bold">
                    {t.name[0]?.toUpperCase() ?? "T"}
                  </div>
                )}
              </div>

              {/* Konten */}
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-serif text-base font-bold text-brand-brown truncate">
                    {t.name}
                  </h3>
                  <span className="flex items-center gap-0.5 text-amber-500">
                    {Array.from({ length: t.rating }).map((_, i) => (
                      <Star key={i} size={13} fill="currentColor" />
                    ))}
                  </span>
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                      t.isActive
                        ? "bg-green-50 text-green-600"
                        : "bg-brand-brown/5 text-brand-gray"
                    }`}
                  >
                    {t.isActive ? "Aktif" : "Tersembunyi"}
                  </span>
                </div>
                {t.product && <p className="text-xs text-brand-gray mt-0.5">Produk: {t.product}</p>}
                <p className="text-sm text-brand-gray mt-1.5 line-clamp-3 italic">
                  &ldquo;{t.text || "Belum ada isi testimoni."}&rdquo;
                </p>
              </div>

              {/* Aksi */}
              <div className="flex md:flex-col gap-2 shrink-0">
                <button
                  onClick={() => toggleActive(t)}
                  className="flex-1 md:flex-none flex items-center justify-center gap-1.5 text-xs font-semibold text-brand-brown bg-brand-light-cream hover:bg-brand-brown/10 px-4 py-2 rounded-lg transition-colors"
                  title={t.isActive ? "Sembunyikan" : "Tampilkan"}
                >
                  {t.isActive ? <EyeOff size={13} /> : <Eye size={13} />}
                  {t.isActive ? "Sembunyikan" : "Tampilkan"}
                </button>
                <button
                  onClick={() => setDeleting(t)}
                  className="flex-1 md:flex-none flex items-center justify-center gap-1.5 text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 px-4 py-2 rounded-lg transition-colors"
                >
                  <Trash2 size={13} />
                  Hapus
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Tambah Testimoni */}
      <AnimatePresence>
        {creating && (
          <ModalShell onClose={() => setCreating(false)} title="Tambah Testimoni Baru">
            <div className="space-y-5">
              {/* Avatar */}
              <div>
                <label className="block text-sm font-semibold text-brand-brown mb-1.5">
                  Foto Avatar (opsional)
                </label>
                <div onClick={() => avatarInputRef.current?.click()} className="w-full cursor-pointer">
                  {avatarPreview ? (
                    <div className="relative w-28 h-28 mx-auto rounded-full overflow-hidden bg-brand-brown/5">
                      <Image src={avatarPreview} alt="Preview" fill className="object-cover" />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setAvatar(null);
                          setAvatarPreview(null);
                        }}
                        className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/70"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ) : (
                    <div className="w-28 h-28 mx-auto rounded-full border-2 border-dashed border-brand-brown/20 bg-brand-cream flex flex-col items-center justify-center gap-1.5 text-center hover:border-brand-terracotta/50 transition-colors">
                      <Upload size={20} className="text-brand-brown/50" />
                      <span className="text-[11px] font-medium text-brand-brown">Pilih foto</span>
                    </div>
                  )}
                </div>
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setAvatar(file);
                      setAvatarPreview(URL.createObjectURL(file));
                    }
                    e.target.value = "";
                  }}
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-brand-brown mb-1.5">
                  Nama <span className="text-red-500">*</span>
                </label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Salsa"
                  className="w-full rounded-xl border border-brand-brown/15 bg-brand-cream px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-terracotta/40"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-brand-brown mb-1.5">
                  Isi Testimoni
                </label>
                <textarea
                  value={review}
                  onChange={(e) => setReview(e.target.value)}
                  rows={3}
                  placeholder="Kesan & cerita pelanggan..."
                  className="w-full rounded-xl border border-brand-brown/15 bg-brand-cream px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-terracotta/40"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-brand-brown mb-1.5">
                  Produk (opsional)
                </label>
                <input
                  value={product}
                  onChange={(e) => setProduct(e.target.value)}
                  placeholder="Contoh: Korean Bento Cake"
                  className="w-full rounded-xl border border-brand-brown/15 bg-brand-cream px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-terracotta/40"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-brand-brown mb-1.5">
                  Rating: {rating} / 5
                </label>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRating(r)}
                      className={`transition-colors ${r <= rating ? "text-amber-500" : "text-brand-brown/15"}`}
                    >
                      <Star size={22} fill="currentColor" />
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center justify-between gap-4 cursor-pointer">
                <span className="text-sm font-semibold text-brand-brown">
                  Tampilkan di halaman publik
                </span>
                <Switch checked={isActive} onChange={setIsActive} />
              </label>

              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => setCreating(false)}
                  className="flex-1 py-3 rounded-xl text-sm font-semibold text-brand-gray bg-brand-light-cream hover:bg-brand-brown/10 transition-colors"
                >
                  Batal
                </button>
                <button
                  onClick={saveCreate}
                  disabled={busy}
                  className="flex-1 py-3 rounded-xl text-sm font-semibold text-white bg-brand-terracotta hover:bg-brand-terracotta-hover transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {busy && <Loader2 size={15} className="animate-spin" />}
                  Simpan Testimoni
                </button>
              </div>
            </div>
          </ModalShell>
        )}
      </AnimatePresence>

      {/* Modal Konfirmasi Hapus */}
      <AnimatePresence>
        {deleting && (
          <ModalShell onClose={() => setDeleting(null)} title="Hapus Testimoni?">
            <p className="text-sm text-brand-gray leading-relaxed">
              Testimoni{" "}
              <span className="font-semibold text-brand-brown">&quot;{deleting.name}&quot;</span>{" "}
              akan dihapus dari halaman publik (diarsipkan di Notion).
            </p>
            <div className="flex gap-3 pt-5">
              <button
                onClick={() => setDeleting(null)}
                className="flex-1 py-3 rounded-xl text-sm font-semibold text-brand-gray bg-brand-light-cream hover:bg-brand-brown/10 transition-colors"
              >
                Batal
              </button>
              <button
                onClick={confirmDelete}
                disabled={busy}
                className="flex-1 py-3 rounded-xl text-sm font-semibold text-white bg-red-500 hover:bg-red-600 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {busy && <Loader2 size={15} className="animate-spin" />}
                Ya, Hapus
              </button>
            </div>
          </ModalShell>
        )}
      </AnimatePresence>
    </div>
  );
}

function ModalShell({
  children,
  title,
  onClose,
}: {
  children: React.ReactNode;
  title: string;
  onClose: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[60] bg-brand-brown/40 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-6"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 40, opacity: 0 }}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        className="bg-white w-full md:max-w-lg rounded-t-3xl md:rounded-3xl shadow-2xl p-4 md:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] md:pb-6 max-h-[90dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-serif text-xl font-bold text-brand-brown">{title}</h3>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-brand-light-cream text-brand-gray flex items-center justify-center hover:bg-brand-brown/10 transition-colors"
          >
            <X size={17} />
          </button>
        </div>
        {children}
      </motion.div>
    </motion.div>
  );
}

function Switch({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`w-11 h-6 rounded-full transition-colors relative ${
        checked ? "bg-brand-terracotta" : "bg-brand-brown/15"
      }`}
    >
      <span
        className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${
          checked ? "left-[22px]" : "left-0.5"
        }`}
      />
    </button>
  );
}
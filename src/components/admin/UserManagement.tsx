"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { Users, Shield, Mail, CheckCircle2, Loader2 } from "lucide-react";
import type { NotionUser, UserRole } from "@/lib/notion-users";

interface UserManagementProps {
  initialUsers: NotionUser[];
}

export default function UserManagement({ initialUsers }: UserManagementProps) {
  const [users, setUsers] = useState<NotionUser[]>(initialUsers);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const { data: session } = useSession();

  const changeRole = async (user: NotionUser, role: UserRole) => {
    setUpdatingId(user.notionPageId);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/users/${user.notionPageId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      let data: { error?: string } = {};
      try {
        data = await res.json();
      } catch {
        // respons bukan JSON — biarkan data kosong
      }
      if (!res.ok) {
        throw new Error(
          data.error ??
            (res.status === 401
              ? "Sesi berakhir, silakan login ulang."
              : `Gagal mengubah role (HTTP ${res.status})`)
        );
      }

      setUsers((prev) =>
        prev.map((u) => (u.notionPageId === user.notionPageId ? { ...u, role } : u))
      );
      setMessage({
        type: "ok",
        text: `Role "${user.name}" diubah menjadi ${role}.`,
      });
      setTimeout(() => setMessage(null), 3500);
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Gagal mengubah role",
      });
      setTimeout(() => setMessage(null), 4000);
    } finally {
      setUpdatingId(null);
    }
  };

  const isSelf = (user: NotionUser) =>
    session?.user?.notionUserId === user.notionPageId;

  return (
    <div className="space-y-6">
      {message && (
        <div
          className={`px-4 py-3 rounded-xl text-sm font-medium flex items-center gap-2 ${
            message.type === "ok" ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-serif text-lg font-semibold text-brand-brown">
            Pengguna Terdaftar ({users.length})
          </h3>
          <p className="text-xs text-brand-gray mt-0.5">
            Daftar akun pengguna yang melakukan login dengan Google OAuth.
            Ubah role untuk memberi/mencabut akses panel admin.
          </p>
        </div>
      </div>

      {users.length === 0 ? (
        <div className="bg-white rounded-2xl border border-brand-brown/8 p-12 text-center text-brand-gray space-y-3">
          <div className="w-12 h-12 mx-auto rounded-full bg-brand-light-cream flex items-center justify-center text-brand-brown/40">
            <Users size={22} />
          </div>
          <p className="font-medium text-brand-brown">Belum ada pengguna terdaftar</p>
          <p className="text-xs text-brand-gray">User yang login via Google akan otomatis tercatat di Notion Users Database.</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-brand-brown/8 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-brand-brown">
              <thead className="bg-brand-light-cream/70 text-brand-gray uppercase font-semibold text-[10px] tracking-wider border-b border-brand-brown/8">
                <tr>
                  <th className="px-6 py-4">Nama Pengguna</th>
                  <th className="px-6 py-4">Email</th>
                  <th className="px-6 py-4">Peran (Role)</th>
                  <th className="px-6 py-4">Tanggal Bergabung</th>
                  <th className="px-6 py-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-brown/8 font-medium">
                {users.map((u) => {
                  const self = isSelf(u);
                  return (
                    <tr key={u.id} className="hover:bg-brand-brown/[0.02] transition-colors">
                      <td className="px-6 py-4 flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-brand-terracotta/10 text-brand-terracotta flex items-center justify-center font-bold text-sm shrink-0">
                          {u.name ? u.name[0].toUpperCase() : "U"}
                        </div>
                        <span className="font-semibold text-brand-brown text-sm truncate max-w-[180px]">
                          {self && "⭐ "}{u.name || "Pengguna Google"}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-brand-gray">
                        <span className="flex items-center gap-1.5">
                          <Mail size={13} className="text-brand-gray/60" />
                          {u.email}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <select
                            value={u.role}
                            disabled={updatingId === u.notionPageId || self}
                            onChange={(e) => changeRole(u, e.target.value as UserRole)}
                            className={`text-xs font-bold px-2.5 py-1.5 rounded-full border cursor-pointer focus:outline-none transition-colors disabled:cursor-not-allowed disabled:opacity-70 ${
                              u.role === "admin"
                                ? "bg-purple-50 text-purple-700 border-purple-200"
                                : "bg-blue-50 text-blue-700 border-blue-200"
                            }`}
                            title={self ? "Akun Anda — tidak dapat mengubah role sendiri" : "Ubah peran"}
                          >
                            <option value="customer">customer</option>
                            <option value="admin">admin</option>
                          </select>
                          {updatingId === u.notionPageId && (
                            <Loader2 size={13} className="animate-spin text-brand-gray" />
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-brand-gray">
                        {u.createdAt ? (
                          new Date(u.createdAt).toLocaleDateString("id-ID", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })
                        ) : (
                          "-"
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                          u.role === "admin"
                            ? "text-purple-600 bg-purple-50 border-purple-200"
                            : "text-green-600 bg-green-50 border-green-200"
                        }`}>
                          {u.role === "admin" ? <Shield size={11} /> : <CheckCircle2 size={11} />}
                          {u.role === "admin" ? "Admin" : "Aktif"}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
"use client";

import { useEffect, useState } from "react";
import AdminShell from "@/app/components/AdminShell";
import Portrait from "@/app/components/Portrait";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/format";

type AdminUser = {
  id: string;
  name: string;
  email: string;
  role: "USER" | "ADMIN";
  emailVerified: string | null;
  createdAt: string;
  biographyCount: number;
};

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    let active = true;
    api<{ users: AdminUser[] }>("/admin/users")
      .then((data) => { if (active) setUsers(data.users || []); })
      .catch((err: Error) => { if (active) setError(err.message || "Could not load users."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const filtered = users.filter((user) =>
    `${user.name} ${user.email}`.toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <AdminShell title="Users" subtitle={`${users.length} registered accounts`}>
      <section className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-[20px]">Registered users</h2>
          <input
            className="input max-w-xs" type="search" placeholder="Search name or email" aria-label="Search users"
            value={search} onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {error ? (
          <p className="px-5 py-8 text-sm text-[#A3301A]">{error}</p>
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-[13px]">
              <thead>
                <tr className="border-b border-line bg-sand/60 text-[11px] uppercase tracking-wide text-muted">
                  <th className="px-5 py-4 font-semibold">Name</th>
                  <th className="px-4 py-4 font-semibold">Email</th>
                  <th className="px-4 py-4 font-semibold">Role</th>
                  <th className="px-4 py-4 font-semibold">Verified</th>
                  <th className="px-4 py-4 font-semibold">Biographies</th>
                  <th className="px-4 py-4 font-semibold">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {loading ? (
                  Array.from({ length: 6 }, (_, i) => (
                    <tr key={i}><td colSpan={6} className="px-5 py-4"><div className="skeleton h-5 w-full" /></td></tr>
                  ))
                ) : filtered.length === 0 ? (
                  <tr><td colSpan={6} className="px-5 py-10 text-center text-muted">No users found.</td></tr>
                ) : (
                  filtered.map((user) => (
                    <tr key={user.id} className="hover:bg-paper/60">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <Portrait name={user.name} className="h-8 w-8 shrink-0 text-[11px]" />
                          <span className="font-semibold">{user.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-muted">{user.email}</td>
                      <td className="px-4 py-4">
                        <span className={`badge ${user.role === "ADMIN" ? "badge-approved" : "badge-draft"}`}>{user.role}</span>
                      </td>
                      <td className="px-4 py-4">{user.emailVerified ? "Yes" : "No"}</td>
                      <td className="px-4 py-4">{user.biographyCount}</td>
                      <td className="px-4 py-4 text-muted">{formatDate(user.createdAt)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </AdminShell>
  );
}

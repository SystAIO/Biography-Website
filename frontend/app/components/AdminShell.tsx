"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu } from "lucide-react";
import Wordmark from "./Wordmark";
import { api } from "@/lib/api";

const nav = [
  { href: "/admin", label: "Dashboard", exact: true },
  { href: "/admin/biographies", label: "Biographies" },
  { href: "/admin/biographies?status=PENDING", label: "Pending approvals" },
  { href: "/admin/categories", label: "Categories" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/psychometric", label: "Psychometric tests" },
];

export default function AdminShell({ children, title, subtitle, actions }: {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(0);

  useEffect(() => {
    api<{ user: { email: string } | null }>("/auth/me").then((d) => setEmail(d.user?.email || "")).catch(() => {});
    api<{ counts: { pending: number } }>("/admin/stats").then((d) => setPending(d.counts.pending)).catch(() => {});
  }, []);

  const sidebar = (
    <div className="flex h-full flex-col bg-ink px-5 py-7 text-white">
      <div className="flex items-center gap-2 px-2">
        <Wordmark light />
        <span className="rounded-full border border-white/25 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-white/70">Admin</span>
      </div>
      <nav className="mt-10 flex flex-col gap-1" aria-label="Admin navigation">
        {nav.map((item) => {
          const active = item.exact ? pathname === item.href : pathname.startsWith(item.href.split("?")[0]);
          return (
            <Link
              key={item.label}
              href={item.href}
              onClick={() => setOpen(false)}
              className={`flex items-center justify-between rounded-lg px-3 py-2.5 text-[13px] font-medium transition ${
                active ? "bg-white/10 text-white" : "text-white/65 hover:bg-white/5 hover:text-white"
              }`}
            >
              {item.label}
              {item.label === "Pending approvals" && pending > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-ember px-1 text-[10px] font-bold">{pending}</span>
              )}
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto border-t border-white/10 pt-5 text-[11px] text-white/45">
        Signed in as<br /><span className="text-white/70">{email || "admin"}</span>
      </div>
    </div>
  );

  return (
    <main className="min-h-screen bg-paper">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[260px] lg:block">{sidebar}</aside>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button className="absolute inset-0 bg-black/50" aria-label="Close sidebar" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[270px]">{sidebar}</aside>
        </div>
      )}

      <div className="lg:pl-[260px]">
        <div className="flex items-center gap-3 border-b border-line bg-paper px-5 py-4 lg:hidden">
          <button className="flex h-10 w-10 items-center justify-center rounded-lg border border-line" aria-label="Open menu" onClick={() => setOpen(true)}>
            <Menu size={19} />
          </button>
          <Wordmark />
        </div>

        <div className="px-5 py-8 sm:px-8 lg:px-12 lg:py-10">
          <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h1 className="font-serif text-[34px] leading-tight sm:text-[40px]">{title}</h1>
              {subtitle && <p className="mt-1.5 text-sm text-muted">{subtitle}</p>}
            </div>
            {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
          </div>
          {children}
        </div>
      </div>
    </main>
  );
}

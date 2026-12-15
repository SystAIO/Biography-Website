"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import Wordmark from "./Wordmark";
import type { User } from "@/lib/types";
import { initials } from "@/lib/format";
import { api } from "@/lib/api";

const links = [
  { href: "/", label: "Home" },
  { href: "/celebrities", label: "Celebrities" },
  { href: "/#categories", label: "Categories" },
  { href: "/#how-it-works", label: "About" },
];

export default function SiteHeader() {
  const [user, setUser] = useState<User | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    api<{ user: User | null }>("/auth/me")
      .then((data) => setUser(data.user))
      .catch(() => setUser(null));
  }, []);

  async function signOut() {
    await api("/auth/logout", { method: "POST" }).catch(() => {});
    setUser(null);
    window.location.href = "/";
  }

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-paper/95 backdrop-blur">
      <div className="container-page flex h-[72px] items-center justify-between gap-6">
        <Wordmark />

        <nav className="hidden items-center gap-8 md:flex" aria-label="Main navigation">
          {links.map((link) => (
            <Link key={link.label} href={link.href} className="text-[13px] font-medium text-ink/80 hover:text-ember">
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <>
              <Link href={user.role === "ADMIN" ? "/admin" : "/dashboard"} className="flex items-center gap-2 text-[13px] font-medium">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-navy text-[11px] font-semibold text-white/80">
                  {initials(user.name)}
                </span>
                My biography
              </Link>
              <button onClick={signOut} className="btn btn-outline btn-sm">Sign out</button>
            </>
          ) : (
            <>
              <Link href="/login" className="btn btn-outline btn-sm">Sign in</Link>
              <Link href="/signup" className="btn btn-primary btn-sm">Submit biography</Link>
            </>
          )}
        </div>

        <button
          className="flex h-11 w-11 items-center justify-center rounded-lg border border-line md:hidden"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {open && (
        <div className="border-t border-line bg-paper px-5 py-4 md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {links.map((link) => (
              <Link key={link.label} href={link.href} onClick={() => setOpen(false)} className="rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-sand">
                {link.label}
              </Link>
            ))}
            <div className="mt-3 flex flex-col gap-2">
              {user ? (
                <>
                  <Link href={user.role === "ADMIN" ? "/admin" : "/dashboard"} className="btn btn-primary">My biography</Link>
                  <button onClick={signOut} className="btn btn-outline">Sign out</button>
                </>
              ) : (
                <>
                  <Link href="/login" className="btn btn-outline">Sign in</Link>
                  <Link href="/signup" className="btn btn-primary">Submit biography</Link>
                </>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}

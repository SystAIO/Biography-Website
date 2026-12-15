"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";

/** Home hero search — pushes the query onto the browse page. */
export default function HomeSearch() {
  const router = useRouter();
  const [query, setQuery] = useState("");

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const q = query.trim();
    router.push(q ? `/celebrities?q=${encodeURIComponent(q)}` : "/celebrities");
  }

  return (
    <form
      onSubmit={submit}
      role="search"
      className="flex w-full max-w-[440px] items-center gap-2 rounded-full border border-line bg-white p-1.5 shadow-[0_6px_20px_rgba(18,20,27,0.05)]"
    >
      <Search size={17} className="ml-3 shrink-0 text-muted" aria-hidden="true" />
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search a name, profession or city"
        aria-label="Search biographies"
        className="min-w-0 flex-1 bg-transparent py-1.5 text-[13px] text-ink outline-none placeholder:text-[#9b9ea9]"
      />
      <button type="submit" className="btn btn-primary btn-sm shrink-0">
        <Search size={14} aria-hidden="true" />
        Search
      </button>
    </form>
  );
}

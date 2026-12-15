import Link from "next/link";
import Wordmark from "./Wordmark";

export default function SiteFooter() {
  return (
    <footer className="border-t border-line bg-paper">
      <div className="container-page flex flex-col gap-5 py-8 sm:flex-row sm:items-center sm:justify-between">
        <Wordmark />
        <nav className="flex flex-wrap gap-x-7 gap-y-2 text-[13px] text-muted" aria-label="Footer navigation">
          <Link href="/celebrities" className="hover:text-ink">Celebrities</Link>
          <Link href="/#categories" className="hover:text-ink">Categories</Link>
          <Link href="/login" className="hover:text-ink">Sign in</Link>
          <Link href="/#how-it-works" className="hover:text-ink">About</Link>
        </nav>
        <p className="text-[12px] text-muted">© CelebBio. All rights reserved.</p>
      </div>
    </footer>
  );
}

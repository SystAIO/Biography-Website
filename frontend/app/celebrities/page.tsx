import type { Metadata } from "next";
import { Suspense } from "react";
import SiteHeader from "@/app/components/SiteHeader";
import SiteFooter from "@/app/components/SiteFooter";
import BrowseClient from "@/app/components/celebrities/BrowseClient";
import BrowseSkeleton from "@/app/components/celebrities/BrowseSkeleton";

export const metadata: Metadata = {
  title: "Celebrities",
  description: "Browse every admin-approved biography. Filter by category or search by name.",
};

export default function CelebritiesPage() {
  return (
    <>
      <SiteHeader />
      <main className="min-h-[70vh] bg-paper pb-20">
        <div className="container-page pt-12">
          <p className="eyebrow">Celebrities</p>
          <h1 className="mt-3 text-[clamp(32px,4.4vw,52px)]">Every biography, in one place</h1>
          <p className="mt-3 max-w-[640px] text-[14px] leading-relaxed text-muted">
            Only admin-approved profiles appear here. Filter by category or search by name.
          </p>
          <Suspense fallback={<BrowseSkeleton />}>
            <BrowseClient />
          </Suspense>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

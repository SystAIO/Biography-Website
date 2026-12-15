import Link from "next/link";

export default function Wordmark({ light = false, href = "/" }: { light?: boolean; href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5 no-underline" aria-label="CelebBio home">
      <span className="inline-block h-[10px] w-[10px] rounded-full bg-ember" aria-hidden="true" />
      <span className={`font-serif text-[20px] font-semibold tracking-tight ${light ? "text-white" : "text-ink"}`}>
        CelebBio
      </span>
    </Link>
  );
}

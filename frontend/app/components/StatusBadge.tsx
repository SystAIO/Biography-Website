import { statusClass, statusLabel } from "@/lib/format";

export default function StatusBadge({ status, className = "" }: { status: string; className?: string }) {
  return <span className={`badge ${statusClass(status)} ${className}`}>{statusLabel(status)}</span>;
}

import { initials, initialsColor } from "@/lib/format";

type Props = {
  name: string;
  src?: string;
  className?: string;
  style?: React.CSSProperties;
  rounded?: "full" | "card";
  ariaLabel?: string;
};

/** Portraits fall back to a coloured initials plate — no stock photos. */
export default function Portrait({ name, src, className = "", style, rounded = "full", ariaLabel }: Props) {
  const shape = rounded === "full" ? "rounded-full" : "rounded-2xl";
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={ariaLabel || name} className={`${shape} object-cover ${className}`} style={style} />;
  }
  return (
    <span
      role="img"
      aria-label={ariaLabel || name}
      className={`avatar-initials ${shape} ${className}`}
      style={{ backgroundColor: initialsColor(name), ...style }}
    >
      {initials(name)}
    </span>
  );
}

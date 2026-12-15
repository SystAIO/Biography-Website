import { initials, initialsColor } from "@/lib/format";

type Shape = "card" | "arch" | "circle";

type Props = {
  name: string;
  src?: string | null;
  /** Background colour of the initials plate. Defaults to a stable colour derived from the name. */
  color?: string;
  shape?: Shape;
  className?: string;
  initialsClassName?: string;
  initialsStyle?: React.CSSProperties;
  /** Small pill rendered in the top-left corner (usually the category). */
  badge?: React.ReactNode;
  /** Extra overlays rendered above the plate (e.g. an inset info card). */
  children?: React.ReactNode;
  label?: string;
};

const SHAPES: Record<Shape, string> = {
  card: "rounded-2xl",
  arch: "rounded-t-[220px] rounded-b-2xl",
  circle: "rounded-full",
};

/** Coloured portrait plate with large translucent initials — no stock imagery. */
export default function CardPlate({
  name,
  src,
  color,
  shape = "card",
  className = "",
  initialsClassName = "",
  initialsStyle,
  badge,
  children,
  label,
}: Props) {
  return (
    <div
      className={`relative isolate overflow-hidden ${SHAPES[shape]} ${className}`}
      style={{ backgroundColor: color || initialsColor(name) }}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={label || name} className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <span
          aria-hidden="true"
          className={`avatar-initials absolute inset-0 flex items-center justify-center text-[clamp(44px,7vw,84px)] leading-none ${initialsClassName}`}
          style={initialsStyle}
        >
          {initials(name)}
        </span>
      )}
      {badge ? <div className="absolute left-3 top-3 z-20">{badge}</div> : null}
      {children}
    </div>
  );
}

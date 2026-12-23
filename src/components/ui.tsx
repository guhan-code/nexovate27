import type { ReactNode } from "react";
import { Compass, PenTool, Terminal } from "lucide-react";

export function PlayerClassIcon({
  icon,
  className = "h-5 w-5",
}: {
  icon: "code" | "design" | "explore";
  className?: string;
}) {
  if (icon === "code") return <Terminal className={className} />;
  if (icon === "design") return <PenTool className={className} />;
  return <Compass className={className} />;
}

export function HudTag({
  children,
  className = "",
  dot = true,
}: {
  children: ReactNode;
  className?: string;
  dot?: boolean;
}) {
  return (
    <span className={`hud-tag ${className}`}>
      {dot ? <span className="hud-dot" aria-hidden="true" /> : null}
      <span>{children}</span>
    </span>
  );
}

export function SectionHeading({
  level,
  label,
  title,
  copy,
  align = "left",
}: {
  level: string;
  label: string;
  title: ReactNode;
  copy?: ReactNode;
  align?: "left" | "center";
}) {
  return (
    <div
      className={`section-heading ${align === "center" ? "is-center" : ""}`}
    >
      <HudTag>{`${level} // ${label}`}</HudTag>
      <h2 className="section-title">{title}</h2>
      {copy ? <p className="section-copy">{copy}</p> : null}
    </div>
  );
}

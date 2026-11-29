import { cn } from "@/lib/utils/cn";
export function SectionHeading({ eyebrow, title, description, action, align = "left", className }) {
  const isCentered = align === "center";
  return (
    <div
      className={cn(
        "flex flex-col gap-6",
        isCentered ? "items-center text-center" : "md:flex-row md:items-end md:justify-between",
        className,
      )}
    >
      <div className={cn("max-w-2xl space-y-3", isCentered && "mx-auto")}>
        {eyebrow ? (
          <p className="text-label-sm uppercase tracking-[0.14em] text-muted">{eyebrow}</p>
        ) : null}
        <h2 className="text-h2">{title}</h2>
        {description ? <p className="text-body-lg text-muted">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

type EyebrowProps = {
  children: string;
  tone?: "default" | "light" | "sage";
  className?: string;
};

const toneStyles = {
  default: "border-line bg-white/60 text-ink",
  light: "border-white/20 bg-white/10 text-white backdrop-blur-md",
  sage: "border-transparent bg-sage text-olive",
};

export function Eyebrow({ children, tone = "default", className = "" }: EyebrowProps) {
  return (
    <span
      className={`inline-flex items-center gap-2.5 rounded-full border py-2 pr-4 pl-3.5 text-[13px] font-medium tracking-wide ${toneStyles[tone]} ${className}`}
    >
      <span
        aria-hidden
        className={`h-1.5 w-1.5 rounded-full ${
          tone === "light" ? "bg-white" : "bg-olive"
        }`}
      />
      {children}
    </span>
  );
}

type SectionTitleProps = {
  eyebrow?: string;
  title: string;
  lead?: string;
  align?: "left" | "center";
  tone?: "dark" | "light";
  eyebrowTone?: "default" | "light" | "sage";
  className?: string;
};

export function SectionTitle({
  eyebrow,
  title,
  lead,
  align = "left",
  tone = "dark",
  eyebrowTone,
  className = "",
}: SectionTitleProps) {
  const isLight = tone === "light";

  return (
    <div
      className={`${align === "center" ? "mx-auto max-w-2xl text-center" : "max-w-2xl"} ${className}`}
    >
      {eyebrow ? (
        <Eyebrow
          tone={eyebrowTone ?? (isLight ? "light" : "default")}
          className="mb-5"
        >
          {eyebrow}
        </Eyebrow>
      ) : null}
      <h2 className={`section-title ${isLight ? "text-white" : "text-ink"}`}>{title}</h2>
      {lead ? (
        <p className={`prose-lead mt-5 ${isLight ? "text-white/75" : "text-muted"}`}>{lead}</p>
      ) : null}
    </div>
  );
}

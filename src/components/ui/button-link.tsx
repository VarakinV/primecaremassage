import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

type Variant = "primary" | "outline" | "light";

const base =
  "group/btn inline-flex items-center justify-center gap-3 rounded-full font-semibold whitespace-nowrap transition-all duration-300";

const sizes = {
  md: { root: "py-2 pr-2 pl-6 text-[15px]", icon: "h-9 w-9" },
  lg: { root: "py-2.5 pr-2.5 pl-7 text-base", icon: "h-10 w-10" },
} as const;

const variants: Record<Variant, { root: string; icon: string }> = {
  primary: {
    root: "bg-olive text-white hover:bg-olive-dark",
    icon: "bg-white text-olive group-hover/btn:rotate-45",
  },
  outline: {
    root: "border border-ink/15 bg-transparent text-ink hover:border-olive hover:text-olive",
    icon: "bg-olive text-white group-hover/btn:rotate-45",
  },
  light: {
    root: "bg-white text-ink hover:bg-sage",
    icon: "bg-olive text-white group-hover/btn:rotate-45",
  },
};

type ButtonLinkProps = {
  href: string;
  children: ReactNode;
  variant?: Variant;
  size?: keyof typeof sizes;
  className?: string;
} & Omit<ComponentProps<typeof Link>, "href" | "children">;

export function ButtonLink({
  href,
  children,
  variant = "primary",
  size = "md",
  className = "",
  ...rest
}: ButtonLinkProps) {
  const style = variants[variant];
  const scale = sizes[size];

  return (
    <Link
      href={href}
      className={`${base} ${scale.root} ${style.root} ${className}`}
      {...rest}
    >
      {children}
      <span
        aria-hidden
        className={`flex shrink-0 items-center justify-center rounded-full transition-transform duration-300 ${scale.icon} ${style.icon}`}
      >
        <ArrowUpRight className="h-[18px] w-[18px]" strokeWidth={2} />
      </span>
    </Link>
  );
}

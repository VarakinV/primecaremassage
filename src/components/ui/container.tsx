import type { ReactNode } from "react";

type ContainerProps = {
  children: ReactNode;
  className?: string;
  as?: "div" | "section" | "footer" | "header";
};

export function Container({ children, className = "", as = "div" }: ContainerProps) {
  const Tag = as;

  return (
    <Tag className={`mx-auto w-full max-w-[1320px] px-5 sm:px-8 ${className}`}>
      {children}
    </Tag>
  );
}

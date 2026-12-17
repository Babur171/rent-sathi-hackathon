import { Slot } from "@radix-ui/react-slot";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

type ButtonProps = ComponentProps<"button"> & {
  asChild?: boolean;
  variant?: "primary" | "ghost";
};

export function Button({ asChild, className, variant = "primary", type = "button", ...props }: ButtonProps) {
  const Component = asChild ? Slot : "button";
  return (
    <Component
      {...(!asChild && { type })}
      className={cn(
        "inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-[10px] px-4 text-sm font-semibold disabled:pointer-events-none disabled:opacity-60 motion-safe:transition-colors",
        variant === "primary"
          ? "bg-primary text-primary-fg hover:bg-primary-hover"
          : "border border-line bg-surface text-ink hover:bg-canvas",
        className,
      )}
      {...props}
    />
  );
}

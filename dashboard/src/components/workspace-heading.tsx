import type { ComponentProps } from "react";
import type { LucideIcon } from "lucide-react";

export function WorkspaceHeading({ icon: Icon, children, className = "", ...props }: ComponentProps<"h1"> & { icon: LucideIcon }) {
  return <h1 {...props} className={`rs-title rs-workspace-heading ${className}`}>
    <Icon size={22} strokeWidth={1.7} aria-hidden /><span className="min-w-0">{children}</span>
  </h1>;
}

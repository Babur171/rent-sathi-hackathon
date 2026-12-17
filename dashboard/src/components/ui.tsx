import { forwardRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from "react";

export const Button = ({ className = "", variant = "primary", ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" }) => (
  <button
    {...p}
    className={`min-h-11 rounded-[10px] px-4 font-medium disabled:opacity-60 motion-safe:transition-colors ${
      variant === "primary" ? "bg-primary text-primary-fg hover:bg-primary-hover" : "border border-line bg-surface hover:bg-canvas"
    } ${className}`}
  />
);

type FieldProps = InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; error?: string };

/** Labelled input with hint and error wired up for screen readers. */
export const Field = forwardRef<HTMLInputElement, FieldProps>(function Field({ label, hint, error, id, ...p }, ref) {
  const fid = id ?? p.name;
  const desc = [hint && `${fid}-hint`, error && `${fid}-error`].filter(Boolean).join(" ") || undefined;
  return (
    <div className="space-y-1">
      <label htmlFor={fid} className="block text-sm font-medium">{label}</label>
      <input
        ref={ref}
        id={fid}
        aria-invalid={!!error}
        aria-describedby={desc}
        className={`min-h-11 w-full rounded-md border bg-surface px-3 ${error ? "border-danger" : "border-line"}`}
        {...p}
      />
      {hint && <p id={`${fid}-hint`} className="text-xs text-muted">{hint}</p>}
      {error && <p id={`${fid}-error`} className="text-sm text-danger">{error}</p>}
    </div>
  );
});

export const Alert = ({ tone = "info", children }: { tone?: "info" | "error" | "success" | "pending"; children: ReactNode }) => {
  const styles = {
    info: "border-line bg-surface",
    error: "border-danger/40 bg-danger-bg text-danger",
    success: "border-success/40 bg-success-bg text-success",
    pending: "border-pending/40 bg-pending-bg text-pending",
  }[tone];
  return <div role={tone === "error" ? "alert" : "status"} className={`rounded-xl border p-3 text-sm ${styles}`}>{children}</div>;
};

export const Card = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <div className={`rounded-2xl border border-line bg-surface p-5 shadow-[0_2px_4px_#142a2506] ${className}`}>{children}</div>
);

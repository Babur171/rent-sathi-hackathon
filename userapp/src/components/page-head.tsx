"use client";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useI18n } from "./i18n-provider";
import { Button, Card } from "./ui";

/** Title band at the top of a renter page: icon, heading, optional line of help and controls. */
export function PageHead({ icon: Icon, title, intro, children }: { icon: LucideIcon; title: string; intro?: ReactNode; children?: ReactNode }) {
  return (
    <header className="rs-view-head">
      <div className="rs-view-title">
        <span className="rs-view-icon"><Icon size={22} strokeWidth={1.8} aria-hidden /></span>
        <div className="min-w-0"><h1 className="rs-title">{title}</h1>{intro && <p>{intro}</p>}</div>
      </div>
      {children && <div className="rs-view-actions">{children}</div>}
    </header>
  );
}

/** Centred message with one next step, for empty lists and missing pages. */
export function EmptyState({ icon: Icon, heading, text, href, action }: { icon: LucideIcon; heading?: string; text: string; href: string; action: string }) {
  return (
    <Card className="rs-view-empty">
      <span className="rs-view-icon"><Icon size={24} strokeWidth={1.7} aria-hidden /></span>
      {heading && <h1 className="rs-title">{heading}</h1>}
      <p className="text-muted">{text}</p>
      <Button asChild><Link href={href}>{action}</Link></Button>
    </Card>
  );
}

export function SignInPrompt({ icon, title, text, next }: { icon: LucideIcon; title: string; text: string; next: string }) {
  const { t } = useI18n();
  return <EmptyState icon={icon} heading={title} text={text} href={`/auth?next=${encodeURIComponent(next)}`} action={t("common.signIn")} />;
}

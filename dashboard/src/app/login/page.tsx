"use client";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { loginSchema } from "@rentsathi/shared";
import { api } from "@/lib/api";
import { applyServerErrors, safeNext, useRefreshMe } from "@/lib/auth";
import { useI18n } from "@/components/i18n-provider";
import { Alert, Button, Card, Field } from "@/components/ui";

import { DashboardWordmark } from "@/components/shell";
import { LanguageSwitch } from "@/components/language-switch";

const RENTER_APP = process.env.NEXT_PUBLIC_USERAPP_URL ?? "http://localhost:3000";

export default function LoginPage() {
  return (
    <Suspense>
      <LoginInner />
    </Suspense>
  );
}

function LoginInner() {
  const { t } = useI18n();
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const refresh = useRefreshMe();
  const [error, setErr] = useState<string | null>(null);
  const f = useForm<z.input<typeof loginSchema>>({ resolver: zodResolver(loginSchema) });
  const onSubmit = f.handleSubmit(async (v) => {
    setErr(null);
    try {
      await api("/auth/login", { method: "POST", body: JSON.stringify(v) });
      await refresh();
      router.push(next);
    } catch (e) {
      setErr(applyServerErrors(e, f.setError));
    }
  });
  return (
    <main className="rs-workspace-login">
      <div className="flex items-center justify-between gap-2"><DashboardWordmark /><LanguageSwitch /></div>
      <Card className="rs-login-panel">
        <h1 className="rs-title mb-4 text-xl font-semibold">{t("auth.signInTitle")}</h1>
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          {error && <Alert tone="error">{error}</Alert>}
          <Field label={t("auth.email")} type="email" autoComplete="email" dir="ltr" {...f.register("email")} error={f.formState.errors.email?.message} />
          <Field label={t("auth.password")} type="password" autoComplete="current-password" {...f.register("password")} error={f.formState.errors.password?.message} />
          <Button type="submit" className="w-full" disabled={f.formState.isSubmitting}>{t("common.signIn")}</Button>
          <a href={`${RENTER_APP}/auth/recover`} className="block text-center text-sm text-primary underline">{t("auth.forgot")}</a>
        </form>
      </Card>
    </main>
  );
}

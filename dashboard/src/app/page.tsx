"use client";
import { PanelsTopLeft as HeadingIcon } from "lucide-react";
import { WorkspaceHeading } from "@/components/workspace-heading";
import Link from "next/link";
import { Shell } from "@/components/shell";
import { ApiStatus } from "@/components/api-status";
import { useI18n } from "@/components/i18n-provider";
import { Card } from "@/components/ui";
import { useMe } from "@/lib/auth";
import type { MessageKey } from "@/i18n/messages";

export default function Home() {
  return (
    <Shell>
      <Overview />
    </Shell>
  );
}

function Overview() {
  const { t } = useI18n();
  const u = useMe().data!;
  return (
    <div className="max-w-3xl space-y-6">
      <header>
        <WorkspaceHeading icon={HeadingIcon}>{t("home.title")}</WorkspaceHeading>
        <p className="text-muted">
          {t("home.welcome")} {u.name} (<span dir="ltr">{u.email}</span>)
        </p>
      </header>

      <Card>
        <h2 className="mb-3 font-semibold">{t("home.organizations")}</h2>
        {u.memberships.length === 0 ? (
          <p className="text-muted">
            {t("home.noOrgs")} <Link href="/owner/start" className="text-primary underline">{t("nav.becomeSupplier")}</Link>
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {u.memberships.map((m) => (
              <li key={m.organizationId} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <span className="font-medium">{m.organizationName}</span>
                <span className="text-sm text-muted">
                  {t(`role.${m.role}` as MessageKey)} · {t(`approval.${m.approvalStatus}` as MessageKey)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {u.platformRoles.length > 0 && (
        <Card>
          <h2 className="mb-2 font-semibold">{t("home.platformRoles")}</h2>
          <p>{u.platformRoles.join(", ")}</p>
        </Card>
      )}

      <section>
        <h2 className="mb-2 font-semibold">{t("home.status")}</h2>
        <ApiStatus />
      </section>
    </div>
  );
}

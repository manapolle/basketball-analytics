"use client";

import { SectionLink } from "@/components/ui/section-link";
import { useTranslations } from "next-intl";

/** Client header so the findings section can stay a sync server component. */
export function FindingsSectionHeader({ empty = false }: { empty?: boolean }) {
  const t = useTranslations("Home");
  const tCommon = useTranslations("Common");
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h2 className="type-heading">{t("recentInsights")}</h2>
        <SectionLink href="/findings">{tCommon("seeAll")}</SectionLink>
      </div>
      {empty ? (
        <p className="type-caption text-muted-foreground">{t("insightsEmpty")}</p>
      ) : null}
    </>
  );
}

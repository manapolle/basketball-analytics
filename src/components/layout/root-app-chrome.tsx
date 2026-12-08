import type { ReactNode } from "react";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";

import { OwnerThemeProvider } from "@/components/design-system/theme-provider";
import { SportsShell } from "@/components/sports/sports-shell";
import { SmoothScroll } from "@/components/smooth-scroll";
import { ChartHoverTip } from "@/components/charts/chart-hover-tip";
import { ScrollHoverGuard } from "@/components/continuity/scroll-hover-guard";
import { SortableTables } from "@/components/continuity/sortable-tables";
import { LocaleNavSync } from "@/components/i18n/locale-nav-sync";
import { pickClientMessages } from "@/i18n/client-messages";

/**
 * Locale messages + site chrome. Streamed behind Suspense so `#app-boot` and
 * the document shell can flush before the full message catalog loads.
 */
export async function RootAppChrome({
  locale,
  children,
}: {
  locale: string;
  children: ReactNode;
}) {
  const [allMessages, t] = await Promise.all([
    getMessages(),
    getTranslations("Common"),
  ]);
  const clientMessages = pickClientMessages(allMessages);

  return (
    <NextIntlClientProvider locale={locale} messages={clientMessages}>
      <OwnerThemeProvider>
        <LocaleNavSync />
        <SmoothScroll />
        <ChartHoverTip />
        <ScrollHoverGuard />
        <SortableTables />
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-foreground focus:px-3 focus:py-2 focus:text-background"
        >
          {t("skipToContent")}
        </a>
        <div
          id="main-content"
          data-sortable-tables
          className="flex min-h-dvh min-w-0 flex-col overflow-x-clip"
        >
          <SportsShell>{children}</SportsShell>
        </div>
      </OwnerThemeProvider>
    </NextIntlClientProvider>
  );
}

/**
 * First-byte fallback while messages load: branded chrome so the user is on
 * DRBL, plus streamed route children (usually `loading.tsx`).
 */
export function RootAppChromeFallback({ children }: { children: ReactNode }) {
  return (
    <div
      id="main-content"
      className="flex min-h-dvh min-w-0 flex-col overflow-x-clip"
    >
      <div className="app-shell flex min-h-full min-w-0 flex-1 flex-col overflow-x-clip">
        <div className="flex h-14 shrink-0 items-center border-b border-border/60 px-4">
          <span className="text-[15px] font-bold tracking-tight">DRBL</span>
        </div>
        <div className="relative z-[1] flex min-h-0 min-w-0 flex-1 flex-col overflow-x-clip">
          {children}
        </div>
      </div>
    </div>
  );
}

import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import { getLocale } from "next-intl/server";

import { BouncingBasketball } from "@/components/brand/bouncing-basketball";
import {
  RootAppChrome,
  RootAppChromeFallback,
} from "@/components/layout/root-app-chrome";
import { htmlLang } from "@/i18n/config";
import {
  APP_BOOT_CRITICAL_CSS,
  APP_BOOT_HEAD_SCRIPT,
  APP_BOOT_SCRIPT,
} from "@/lib/app-boot";
import { APPLE_STARTUP_SCREENS, appleStartupHref } from "@/lib/apple-startup";
import { OWNER_THEME_BOOT_SCRIPT } from "@/lib/owner-theme";
import { SCORE_DELAY_BOOT_SCRIPT } from "@/lib/score-delay";
import {
  SITE_DESCRIPTION,
  SITE_KEYWORDS,
  SITE_TITLE_DEFAULT,
} from "@/lib/site-seo";
import { SITE_NAME, SITE_URL } from "@/lib/site-url";

import "./globals.css";
const geistSans = Geist({
  variable: "--font-sans",
  subsets: ["latin", "latin-ext"],
  display: "swap",
  adjustFontFallback: true,
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin", "latin-ext"],
  display: "swap",
  adjustFontFallback: true,
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_TITLE_DEFAULT,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  keywords: [...SITE_KEYWORDS],
  applicationName: "DRBL",
  appleWebApp: {
    capable: true,
    title: "DRBL",
    statusBarStyle: "black-translucent",
    startupImage: APPLE_STARTUP_SCREENS.flatMap((screen) => [
      {
        url: appleStartupHref(screen.width, screen.height, false),
        media: `${screen.media} and (prefers-color-scheme: light)`,
      },
      {
        url: appleStartupHref(screen.width, screen.height, true),
        media: `${screen.media} and (prefers-color-scheme: dark)`,
      },
    ]),
  },
  formatDetection: { telephone: false },
  other: {
    "apple-mobile-web-app-capable": "yes",
  },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "en_US",
    title: SITE_TITLE_DEFAULT,
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE_DEFAULT,
    description: SITE_DESCRIPTION,
  },
};

/** Device-width + safe-area for notched iPhones; zoom allowed for a11y. */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f2f2f7" },
    { media: "(prefers-color-scheme: dark)", color: "#0c0d11" },
  ],
};

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  // Locale only — message catalogs load inside Suspense so `#app-boot` can
  // flush in the first HTML before the heavy i18n work finishes.
  const locale = await getLocale();

  return (
    <html
      lang={htmlLang(locale)}
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable}`}
    >
      <body className="min-h-dvh min-w-0 overflow-x-clip bg-background font-sans text-base text-foreground">
        {/* Plain <script>/<style> so hard-load splash paints before first
            frame; next/script beforeInteractive waits on the runtime. */}
        <script
          id="owner-theme-boot"
          dangerouslySetInnerHTML={{ __html: OWNER_THEME_BOOT_SCRIPT }}
        />
        <style
          id="app-boot-critical"
          dangerouslySetInnerHTML={{ __html: APP_BOOT_CRITICAL_CSS }}
        />
        <script
          id="app-boot-head"
          dangerouslySetInnerHTML={{ __html: APP_BOOT_HEAD_SCRIPT }}
        />
        <script
          id="score-delay-boot"
          dangerouslySetInnerHTML={{ __html: SCORE_DELAY_BOOT_SCRIPT }}
        />
        {/* Styles live in APP_BOOT_CRITICAL_CSS. Boot scripts toggle
            html.booting / #app-boot.is-hiding only — no inline style writes
            before hydrate (that caused style-attribute mismatches). */}
        <div id="app-boot" aria-hidden="true" suppressHydrationWarning>
          <BouncingBasketball size={88} />
          <p data-boot-word="" suppressHydrationWarning>
            DRBL
          </p>
          <div className="bb-meter" />
        </div>
        <script id="app-boot-script" dangerouslySetInnerHTML={{ __html: APP_BOOT_SCRIPT }} />
        <Suspense fallback={<RootAppChromeFallback>{children}</RootAppChromeFallback>}>
          <RootAppChrome locale={locale}>{children}</RootAppChrome>
        </Suspense>
      </body>
    </html>
  );
}

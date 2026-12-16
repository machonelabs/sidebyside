import type { Metadata, Viewport } from "next";
import { Analytics } from "@/components/Analytics";
import { PartnerCode } from "@/components/PartnerCode";
import { CheckoutAfterSignIn } from "@/components/CheckoutAfterSignIn";
import { Suspense } from "react";
import { Caveat, DM_Mono, Fraunces, Instrument_Sans, Nunito, Pacifico, Permanent_Marker } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import { ClerkAccountBridge, SignedOutReset } from "@/components/Account";
import { FeedbackWidget } from "@/components/FeedbackWidget";
import { UsageBeacon } from "@/components/UsageBeacon";
import { FooterGate } from "@/components/FooterGate";
import { HeaderScroll } from "@/components/HeaderScroll";
import { Providers } from "@/components/Providers";
import { RouteWidth } from "@/components/RouteWidth";
import { ACCOUNTS_ENABLED, SIGNED_OUT_URL } from "@/lib/accounts";
import { ServiceWorker } from "@/components/ServiceWorker";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { site } from "@/content/site";
import { themeBootScript } from "@/lib/themes";
import "./globals.css";

const display = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
  axes: ["SOFT", "WONK", "opsz"],
  display: "swap",
});
const body = Nunito({ subsets: ["latin"], variable: "--font-body", display: "swap", preload: false });
// One plain typeface for the whole site. (The other fonts above are only for captions printed on strips.)
const ui = Instrument_Sans({ subsets: ["latin"], variable: "--font-ui", display: "swap" });
const hand = Caveat({ subsets: ["latin"], variable: "--font-hand", weight: ["500", "600", "700"], display: "swap" });
const mono = DM_Mono({ subsets: ["latin"], variable: "--font-mono", weight: ["400", "500"], display: "swap" });
// Extra caption fonts: not preloaded, so they only download when someone uses them.
const marker = Permanent_Marker({ subsets: ["latin"], variable: "--font-marker", weight: "400", display: "swap", preload: false });
const script = Pacifico({ subsets: ["latin"], variable: "--font-script", weight: "400", display: "swap", preload: false });

const siteUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Side by Side Booth: free online photobooth, together or far apart",
    template: "%s · Side by Side Booth",
  },
  description: site.description,
  applicationName: "Side by Side Booth",
  keywords: [
    "side by side photobooth",
    "side by side photo booth",
    "online photo booth",
    "free online photo booth",
    "virtual photo booth",
    "photo strip maker",
    "photo booth strip",
    "long distance photo booth",
    "photo booth for couples",
    "webcam photo booth",
    "printable photo strips",
  ],
  authors: [{ name: "Mach One Labs", url: "https://machonelabs.com" }],
  creator: "Mach One Labs",
  publisher: "Mach One Labs",
  category: "photography",
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
  appleWebApp: { capable: true, title: "Side by Side Booth", statusBarStyle: "default" },
  openGraph: {
    siteName: "Side by Side Booth",
    title: "Side by Side Booth: free online photobooth, together or far apart",
    description: "Make photo-booth strips on your phone or laptop, together or with someone far away. Download or print them at true size. Free, no app.",
    type: "website",
    locale: "en_US",
    images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "Two people making a photo-booth strip together from far apart" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Side by Side Booth: free online photobooth",
    description: "Photo-booth strips on your phone or laptop, together or far apart. Free, no app.",
    images: ["/og.jpg"],
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#141414" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

/** Our own class names on Clerk's windows, so the phone layout doesn't depend on Clerk's internal markup. */
const CLERK_APPEARANCE = {
  elements: {
    modalBackdrop: "sbs-clerk-backdrop",
    modalContent: "sbs-clerk-modal",
    rootBox: "sbs-clerk-root",
    cardBox: "sbs-clerk-cardbox",
    card: "sbs-clerk-card",
  },
};

/** Wraps the app in Clerk only when accounts are configured. */
function AccountShell({ children }: { children: React.ReactNode }) {
  if (!ACCOUNTS_ENABLED) return <>{children}</>;
  return (
    <ClerkProvider
      afterSignOutUrl={SIGNED_OUT_URL}
      // The Clerk instance's home is machonelabs.com; without these, a sign-in with no return address lands there.
      signInFallbackRedirectUrl="/me"
      signUpFallbackRedirectUrl="/me"
      appearance={CLERK_APPEARANCE}
    >
      <ClerkAccountBridge>{children}</ClerkAccountBridge>
      <Suspense fallback={null}>
        <SignedOutReset />
      </Suspense>
    </ClerkProvider>
  );
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-theme="light"
      suppressHydrationWarning
      className={`${display.variable} ${body.variable} ${hand.variable} ${mono.variable} ${marker.variable} ${script.variable} ${ui.variable}`}
    >
      <head>
        {/* Sets the saved theme before first paint, so there's no flash of the wrong colours. */}
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <AccountShell>
          <Providers>
            <SiteHeader />
            <main id="main" tabIndex={-1}>
              {children}
            </main>
            <Suspense fallback={null}>
              <FooterGate>
                <SiteFooter />
              </FooterGate>
            </Suspense>
            <Suspense fallback={null}>
              <FeedbackWidget />
            </Suspense>
            <Suspense fallback={null}>
              <RouteWidth />
            </Suspense>
            <Suspense fallback={null}>
              <UsageBeacon />
            </Suspense>
            <HeaderScroll />
            <Suspense fallback={null}>
              <CheckoutAfterSignIn />
            </Suspense>
          </Providers>
        </AccountShell>
        <ServiceWorker />
        <Analytics />
        <PartnerCode />
      </body>
    </html>
  );
}

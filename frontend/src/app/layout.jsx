import { Montserrat, Playfair_Display } from "next/font/google";
import { ToastProvider } from "@/components/ui/Toast";
import { siteConfig } from "@/constants/site";
import { AuthProvider } from "@/lib/auth";
import { env } from "@/lib/env";
import { ShopProvider } from "@/lib/shop";
import { SmoothScroll } from "@/components/SmoothScroll";
import "@/styles/tokens.css";
import "@/styles/globals.css";

const montserrat = Montserrat({
  subsets: ["latin"],
  variable: "--font-montserrat",
  display: "swap",
});

const display = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-playfair",
  weight: ["600", "700"],
});

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000/api/v1";

async function siteDetails() {
  try {
    const response = await fetch(`${API_URL}/settings`, {
      headers: { accept: "application/json" },
      next: { revalidate: 300 },
    });
    if (!response.ok) {
      return null;
    }
    const payload = await response.json();
    return payload.data?.site ?? null;
  } catch {
    return null;
  }
}

export async function generateMetadata() {
  const site = await siteDetails();
  const name = site?.name || siteConfig.name;
  const tagline = site?.tagline || siteConfig.tagline;
  const description = site?.description || siteConfig.description;
  return {
    metadataBase: new URL(env.NEXT_PUBLIC_SITE_URL),
    title: {
      default: `${name} — ${tagline}`,
      template: `%s | ${name}`,
    },
    description,
    icons: site?.favicon ? { icon: site.favicon } : undefined,
    openGraph: {
      type: "website",
      siteName: name,
      title: `${name} — ${tagline}`,
      description,
      images: site?.logo ? [{ url: site.logo }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: `${name} — ${tagline}`,
      description,
    },
    robots: { index: true, follow: true },
  };
}

export default async function RootLayout({ children }) {
  const site = await siteDetails();
  const name = site?.name || siteConfig.name;
  const structuredData = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Organization",
    name,
    url: env.NEXT_PUBLIC_SITE_URL,
    description: site?.description || siteConfig.description,
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer service",
      email: site?.email || siteConfig.contact.email,
      telephone: site?.phone || siteConfig.contact.phone,
    },
  });
  return (
    <html
      lang={site?.language || "en"}
      className={`${montserrat.variable} ${display.variable}`}
      suppressHydrationWarning
    >
      <body suppressHydrationWarning>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: structuredData }} />
        <SmoothScroll>
          <ToastProvider>
            <AuthProvider>
              <ShopProvider>{children}</ShopProvider>
            </AuthProvider>
          </ToastProvider>
        </SmoothScroll>
      </body>
    </html>
  );
}

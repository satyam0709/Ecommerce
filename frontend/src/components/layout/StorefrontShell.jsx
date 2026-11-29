import { AnnouncementBar } from "@/components/layout/AnnouncementBar";
import { QuoteSplashGate } from "@/components/layout/QuoteSplashGate";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteSettingsProvider } from "@/lib/site-settings";

export function StorefrontShell({ children }) {
  return (
    <SiteSettingsProvider>
      <QuoteSplashGate>
        <div className="flex min-h-dvh flex-col">
          <AnnouncementBar />
          <SiteHeader />
          <main className="flex-1">{children}</main>
          <SiteFooter />
        </div>
      </QuoteSplashGate>
    </SiteSettingsProvider>
  );
}

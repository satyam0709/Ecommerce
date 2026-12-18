import { AnnouncementBar } from "@/components/layout/AnnouncementBar";
import { Header } from "@/components/layout/Header";
import { QuoteSplashGate } from "@/components/layout/QuoteSplashGate";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { DeferredMascot } from "@/components/mascot/DeferredMascot";
import { SiteSettingsProvider } from "@/lib/site-settings";

export function StorefrontShell({ children }) {
  return (
    <SiteSettingsProvider>
      <QuoteSplashGate>
        <div className="flex min-h-dvh flex-col">
          <AnnouncementBar />
          <Header />
          <main id="main-content" className="flex-1">
            {children}
          </main>
          <SiteFooter />
          <DeferredMascot />
        </div>
      </QuoteSplashGate>
    </SiteSettingsProvider>
  );
}

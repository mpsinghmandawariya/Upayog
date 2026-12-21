import type { ReactNode } from "react";
import { Layers, LogIn, UserPlus } from "lucide-react";
import { Link } from "react-router-dom";
import { LanguageToggle } from "@/components/common/LanguageToggle";
import { ThemeToggle } from "@/components/common/ThemeToggle";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/hooks/useLanguage";

export function PublicLayout({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth();
  const { t } = useLanguage();

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-30 border-b bg-card/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight">Upayog</span>
              <span className="block text-[11px] leading-none text-muted-foreground">
                {t("One Account • All Shops", "एक खाता • सभी दुकानें")}
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <LanguageToggle compact />
            <ThemeToggle />
            {isAuthenticated ? (
              <Button size="sm" asChild className="h-9 rounded-full px-4 font-semibold">
                <Link to="/app">{t("Open App", "ऐप खोलें")}</Link>
              </Button>
            ) : (
              <>
                <Button variant="outline" size="sm" asChild className="h-9 rounded-full px-3.5">
                  <Link to="/login" className="gap-1.5">
                    <LogIn className="h-4 w-4" />
                    <span className="hidden sm:inline">{t("Sign In", "लॉगिन")}</span>
                  </Link>
                </Button>
                <Button size="sm" asChild className="h-9 rounded-full px-4 font-semibold">
                  <Link to="/register" className="gap-1.5">
                    <UserPlus className="h-4 w-4" />
                    <span>{t("Start Free", "शुरू करें")}</span>
                  </Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8">{children}</main>

      <footer className="border-t bg-card/60 py-5">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 text-xs text-muted-foreground sm:px-6">
          <span>Upayog • {t("Simple Business & Rental App", "आसान व्यापार और किराया ऐप")}</span>
          <div className="flex items-center gap-4">
            <Link to="/design-system" className="hover:text-foreground transition-colors">
              {t("Colour Studio", "रंग डिज़ाइन")}
            </Link>
            <Link to="/system-status" className="hover:text-foreground transition-colors">
              {t("System Status", "सिस्टम स्थिति")}
            </Link>
            <Link to="/roadmap" className="hover:text-foreground transition-colors">
              {t("Roadmap", "रोडमैप")}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

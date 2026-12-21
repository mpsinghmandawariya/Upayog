import { useState } from "react";
import { Building2, Palette, PlusCircle, Search, ShieldAlert, User } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/hooks/useLanguage";
import { getOdooAppCatalog } from "@/utils/odooNavigation";

interface OdooAppLauncherProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function OdooAppLauncher({ open, onOpenChange }: OdooAppLauncherProps) {
  const { user, activeBusinessDetails } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");

  const apps = getOdooAppCatalog(activeBusinessDetails);
  const q = query.trim().toLowerCase();
  const filtered = q
    ? apps.filter(
        (a) =>
          a.titleEn.toLowerCase().includes(q) ||
          a.titleHi.includes(q) ||
          a.descEn.toLowerCase().includes(q)
      )
    : apps;

  const go = (to: string) => {
    onOpenChange(false);
    setQuery("");
    navigate(to);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] max-w-2xl overflow-y-auto rounded-3xl p-5 sm:p-6">
        <DialogHeader className="space-y-1">
          <DialogTitle className="flex items-center gap-2 text-lg font-bold">
            <Building2 className="h-5 w-5 text-primary" />
            {activeBusinessDetails?.business.name ?? "Upayog"} • {t("All Apps", "सभी ऐप्स")}
          </DialogTitle>
          <DialogDescription className="text-xs">
            {t(
              "Only the tools allowed for your business & role appear below.",
              "केवल आपके व्यवसाय और रोल के लिए उपलब्ध ऐप्स नीचे दिख रहे हैं।"
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="relative">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            className="h-10 rounded-xl pl-9 text-sm"
            placeholder={t("Jump to app...", "ऐप खोजें...")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        {/* Classic Odoo Squircle App Tiles */}
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {filtered.map((app) => {
            const Icon = app.icon;
            return (
              <button
                key={app.to}
                type="button"
                onClick={() => go(app.to)}
                className="group flex flex-col items-center rounded-2xl border bg-background p-3.5 text-center transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md active:scale-95"
              >
                <div
                  className={`mb-2.5 flex h-12 w-12 items-center justify-center rounded-2xl shadow-sm transition-transform group-hover:scale-105 ${app.squircleClass}`}
                >
                  <Icon className="h-6 w-6" />
                </div>
                <p className="text-xs font-bold leading-tight text-foreground">
                  {t(app.titleEn, app.titleHi)}
                </p>
                <p className="mt-0.5 line-clamp-1 text-[10px] text-muted-foreground">
                  {t(app.shortEn, app.shortHi)}
                </p>
              </button>
            );
          })}
        </div>

        {/* Quick System Links */}
        <div className="flex flex-wrap items-center gap-2 border-t pt-3 text-xs">
          <Link
            to="/onboarding"
            onClick={() => onOpenChange(false)}
            className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-semibold hover:bg-muted"
          >
            <PlusCircle className="h-3.5 w-3.5 text-primary" />
            {t("Add Business", "नया व्यवसाय")}
          </Link>
          <Link
            to="/app/profile"
            onClick={() => onOpenChange(false)}
            className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-semibold hover:bg-muted"
          >
            <User className="h-3.5 w-3.5 text-muted-foreground" />
            {t("Profile", "प्रोफ़ाइल")}
          </Link>
          <Link
            to="/design-system"
            onClick={() => onOpenChange(false)}
            className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-semibold hover:bg-muted"
          >
            <Palette className="h-3.5 w-3.5 text-muted-foreground" />
            {t("Themes", "थीम्स")}
          </Link>
          {user?.isPlatformSuperAdmin ? (
            <Link
              to="/app/admin"
              onClick={() => onOpenChange(false)}
              className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/5 px-3 py-1.5 font-semibold text-primary hover:bg-primary/10"
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              Super-Admin
            </Link>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}

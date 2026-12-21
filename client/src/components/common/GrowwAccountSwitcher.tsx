import {
  Check,
  ChevronRight,
  Languages,
  LogOut,
  Moon,
  Plus,
  Settings,
  Sun,
  User
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { BusinessCategoryIcon } from "@/components/common/BusinessCategoryIcon";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { INDUSTRY_THEMES, type ThemeId } from "@/design-system/industryThemes";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/hooks/useLanguage";
import { useTheme } from "@/hooks/useTheme";

interface GrowwAccountSwitcherProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function GrowwAccountSwitcher({ open, onOpenChange }: GrowwAccountSwitcherProps) {
  const navigate = useNavigate();
  const { user, businesses, activeBusinessId, switchBusiness, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { lang, toggleLang, t } = useLanguage();

  const initials = (user?.fullName ?? "U")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const handleSelectBusiness = async (businessId: string) => {
    try {
      await switchBusiness(businessId);
      onOpenChange(false);
      const biz = businesses.find((b) => b.id === businessId);
      toast.success(
        t(`Switched to ${biz?.name ?? "business"}`, `${biz?.name ?? "दुकान"} खुल गई`)
      );
    } catch {
      toast.error(t("Could not switch account", "खाता बदलने में समस्या आई"));
    }
  };

  const handleLogout = async () => {
    await logout();
    onOpenChange(false);
    navigate("/login");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-md overflow-y-auto rounded-2xl p-0">
        <div className="border-b bg-muted/40 p-5">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              <Avatar className="h-11 w-11">
                <AvatarFallback className="bg-primary text-sm font-bold text-primary-foreground">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="text-left">
                <p className="text-base font-bold">{user?.fullName}</p>
                <p className="text-xs font-normal text-muted-foreground">
                  {user?.mobile} • {user?.email}
                </p>
              </div>
            </DialogTitle>
            <DialogDescription className="sr-only">
              Switch between your shops and rental accounts
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="space-y-5 p-5">
          {/* Switch Business Section (Groww Multi-Account Style) */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {t("Your Shops & Businesses", "आपकी दुकानें और व्यवसाय")} ({businesses.length})
              </p>
            </div>

            <div className="space-y-2">
              {businesses.map((biz) => {
                const isActive = biz.id === activeBusinessId;
                const themeDef = INDUSTRY_THEMES[biz.businessType as ThemeId] ?? INDUSTRY_THEMES.UPAYOG;
                const p = theme === "dark" ? themeDef.dark : themeDef.light;
                return (
                  <button
                    key={biz.id}
                    type="button"
                    onClick={() => void handleSelectBusiness(biz.id)}
                    className={`flex w-full items-center justify-between rounded-xl border p-3.5 text-left transition-all ${
                      isActive
                        ? "border-primary bg-primary/5 ring-2 ring-primary/20"
                        : "hover:bg-muted/50"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                        style={{ backgroundColor: p.primary, color: p.primaryForeground }}
                      >
                        <BusinessCategoryIcon code={biz.businessType} className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-foreground">{biz.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {themeDef.name} • {biz.city}
                        </p>
                      </div>
                    </div>
                    {isActive ? (
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground">
                        <Check className="h-3.5 w-3.5" />
                      </span>
                    ) : (
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    )}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  onOpenChange(false);
                  navigate("/onboarding");
                }}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-primary/50 p-3.5 text-sm font-semibold text-primary transition-colors hover:bg-primary/5"
              >
                <Plus className="h-4 w-4" />
                {t("Add Another Shop or Rental", "नई दुकान या किराया जोड़ें")}
              </button>
            </div>
          </div>

          {/* Simple Quick Controls */}
          <div className="grid grid-cols-2 gap-2.5">
            <Button
              type="button"
              variant="outline"
              onClick={toggleLang}
              className="h-11 justify-start gap-2 rounded-xl"
            >
              <Languages className="h-4 w-4 text-primary" />
              <span>{lang === "en" ? "हिंदी में देखें" : "Switch to English"}</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={toggleTheme}
              className="h-11 justify-start gap-2 rounded-xl"
            >
              {theme === "light" ? (
                <Moon className="h-4 w-4 text-primary" />
              ) : (
                <Sun className="h-4 w-4 text-primary" />
              )}
              <span>
                {theme === "light" ? t("Dark Mode", "डार्क मोड") : t("Light Mode", "लाइट मोड")}
              </span>
            </Button>
          </div>

          {/* Account Actions */}
          <div className="space-y-1.5 border-t pt-3">
            <button
              type="button"
              onClick={() => {
                onOpenChange(false);
                navigate("/app/profile");
              }}
              className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-muted"
            >
              <span className="flex items-center gap-2.5">
                <User className="h-4 w-4 text-muted-foreground" />
                {t("My Profile & Security", "मेरी प्रोफ़ाइल और सुरक्षा")}
              </span>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </button>

            <button
              type="button"
              onClick={() => {
                onOpenChange(false);
                navigate("/app/settings");
              }}
              className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-muted"
            >
              <span className="flex items-center gap-2.5">
                <Settings className="h-4 w-4 text-muted-foreground" />
                {t("Shop Settings", "दुकान सेटिंग्स")}
              </span>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </button>

            <button
              type="button"
              onClick={() => void handleLogout()}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-destructive hover:bg-destructive/10"
            >
              <LogOut className="h-4 w-4" />
              {t("Logout", "लॉग आउट")}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

import { useCallback, useEffect, useState } from "react";
import { Bell, CheckCheck, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/hooks/useLanguage";
import { extractApiError } from "@/services/apiClient";
import { industryService } from "@/services/industryService";
import { getBusinessLane } from "@/utils/accessControl";
import { formatDateTime } from "@/utils/formatters";

export function NotificationsPage() {
  const { activeBusinessId, activeBusinessDetails } = useAuth();
  const { t } = useLanguage();
  const lane = getBusinessLane(activeBusinessDetails?.business.businessType);

  const [items, setItems] = useState<
    Array<{ _id: string; type: string; title: string; message: string; isRead: boolean; createdAt: string }>
  >([]);

  const loadData = useCallback(async () => {
    if (!activeBusinessId) return;
    try {
      const res = await industryService.listNotifications();
      setItems(res.notifications);
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  }, [activeBusinessId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleScan = async () => {
    try {
      const res = await industryService.scanReminders();
      toast.success(
        t(`Found ${res.generatedCount} new reminder(s)`, `${res.generatedCount} नया अलर्ट मिला`)
      );
      void loadData();
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await industryService.markAllNotificationsRead();
      toast.success(t("All marked read", "सभी पढ़े हुए माने गए"));
      void loadData();
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
            {lane === "RENTAL"
              ? t("Rent Reminders & Alerts", "किराया रिमाइंडर और अलर्ट")
              : lane === "GOLD_LOAN"
                ? t("Loan Due Reminders", "लोन व ब्याज अलर्ट")
                : t("Shop Alerts & Reminders", "दुकान अलर्ट और रिमाइंडर")}
          </h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            {lane === "RENTAL"
              ? t("See upcoming rent dates and overdue tenants.", "किराए की तारीख और बकाया किरायेदार देखें।")
              : lane === "GOLD_LOAN"
                ? t("Track loan interest and maturity due dates.", "ब्याज व लोन की तारीख समय पर देखें।")
                : t("Low stock warnings and pending payment alerts.", "कम स्टॉक और बकाया पेमेंट की सूचना देखें।")}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => void handleScan()}
            className="h-10 rounded-full gap-1.5"
          >
            <RefreshCw className="h-4 w-4" />
            {t("Check Due Now", "अभी जांचें")}
          </Button>
          {items.length > 0 ? (
            <Button size="sm" onClick={() => void handleMarkAllRead()} className="h-10 rounded-full gap-1.5">
              <CheckCheck className="h-4 w-4" />
              {t("Clear Unread", "सब पढ़ा चिह्नित करें")}
            </Button>
          ) : null}
        </div>
      </div>

      {items.length === 0 ? (
        <Card className="rounded-2xl border p-8 text-center">
          <Bell className="mx-auto h-10 w-10 text-muted-foreground" />
          <p className="mt-3 text-base font-bold">
            {t("No alerts right now", "अभी कोई अलर्ट नहीं है")}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {t(
              "Tap 'Check Due Now' anytime to scan for pending dates.",
              "बकाया जांचने के लिए 'अभी जांचें' दबाएं।"
            )}
          </p>
          <Button className="mt-4 h-11 rounded-2xl px-6" onClick={() => void handleScan()}>
            {t("Check Due Now", "अभी जांचें")}
          </Button>
        </Card>
      ) : (
        <div className="space-y-2.5">
          {items.map((n) => (
            <Card
              key={n._id}
              className={`rounded-2xl border ${!n.isRead ? "border-primary/40 bg-primary/5" : ""}`}
            >
              <CardContent className="flex items-center justify-between gap-4 p-4">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
                    <Bell className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold">{n.title}</p>
                      <Badge variant="outline" className="rounded-full text-[10px]">
                        {n.type}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">{n.message}</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">{formatDateTime(n.createdAt)}</p>
                  </div>
                </div>
                {!n.isRead ? (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-9 rounded-xl"
                    onClick={() => {
                      void industryService.markNotificationRead(n._id).then(() => loadData());
                    }}
                  >
                    {t("Done", "ठीक")}
                  </Button>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

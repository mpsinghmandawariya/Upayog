import { useCallback, useEffect, useState } from "react";
import { Check, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/common/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import { extractApiError } from "@/services/apiClient";
import { industryService } from "@/services/industryService";
import { formatDate, formatPaiseToInr } from "@/utils/formatters";

export function SubscriptionPage() {
  const { organizations, refreshWorkspace } = useAuth();
  const orgId = organizations[0]?.id;
  const [plans, setPlans] = useState<Awaited<ReturnType<typeof industryService.listPlans>>>([]);
  const [current, setCurrent] = useState<Awaited<ReturnType<typeof industryService.getOrgSubscription>> | null>(null);
  const [cycle, setCycle] = useState<"MONTHLY" | "YEARLY">("MONTHLY");

  const loadData = useCallback(async () => {
    try {
      const p = await industryService.listPlans();
      setPlans(p);
      if (orgId) {
        const sub = await industryService.getOrgSubscription(orgId);
        setCurrent(sub);
      }
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  }, [orgId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSelectPlan = async (planCode: string) => {
    if (!orgId) {
      toast.error("Create an organization first");
      return;
    }
    try {
      await industryService.changePlan({ organizationId: orgId, planCode, billingCycle: cycle });
      await refreshWorkspace();
      toast.success(`Switched plan to ${planCode}`);
      void loadData();
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="SaaS Subscription & Usage Quotas"
        description="Manage organization subscription plans, billing cycles, and business/employee limits."
        actions={
          <div className="flex gap-2">
            <Button size="sm" variant={cycle === "MONTHLY" ? "default" : "outline"} onClick={() => setCycle("MONTHLY")}>
              Monthly
            </Button>
            <Button size="sm" variant={cycle === "YEARLY" ? "default" : "outline"} onClick={() => setCycle("YEARLY")}>
              Yearly
            </Button>
          </div>
        }
      />

      {current ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-4 w-4 text-primary" />
              Active Plan: {current.plan?.name ?? current.subscription.planCode}
            </CardTitle>
            <CardDescription>
              Businesses Used: {current.usage.businessesUsed} / {current.plan?.maxBusinesses ?? 5} •
              Employees: {current.usage.employeesUsed} • Renews: {formatDate(current.subscription.currentPeriodEnd)}
            </CardDescription>
          </CardHeader>
        </Card>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {plans.map((plan) => {
          const isCurrent = current?.subscription.planCode === plan.code;
          const price = cycle === "YEARLY" ? plan.yearlyPricePaise : plan.monthlyPricePaise;
          return (
            <Card key={plan.code} className={isCurrent ? "border-primary ring-2 ring-primary/20" : ""}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">{plan.name}</CardTitle>
                  {isCurrent ? <Badge variant="success">Active</Badge> : null}
                </div>
                <CardDescription>{plan.description}</CardDescription>
                <p className="pt-2 font-mono text-2xl font-bold">
                  {formatPaiseToInr(price)}
                  <span className="text-xs font-normal text-muted-foreground">
                    /{cycle === "YEARLY" ? "yr" : "mo"}
                  </span>
                </p>
              </CardHeader>
              <CardContent className="space-y-4 text-xs">
                <ul className="space-y-1.5 text-muted-foreground">
                  <li className="flex items-center gap-1.5">
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                    Up to {plan.maxBusinesses} businesses
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                    Up to {plan.maxEmployeesPerBusiness} employees / business
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                    {plan.maxStorageMb} MB document storage
                  </li>
                </ul>
                <Button
                  type="button"
                  className="w-full"
                  variant={isCurrent ? "outline" : "default"}
                  disabled={isCurrent}
                  onClick={() => void handleSelectPlan(plan.code)}
                >
                  {isCurrent ? "Current Plan" : `Switch to ${plan.name}`}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

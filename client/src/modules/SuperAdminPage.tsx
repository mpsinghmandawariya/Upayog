import { useCallback, useEffect, useState } from "react";
import { Building2, IndianRupee, ShieldAlert, Users } from "lucide-react";
import { toast } from "sonner";
import { DataTable } from "@/components/common/DataTable";
import { MetricCard } from "@/components/common/MetricCard";
import { PageHeader } from "@/components/common/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { extractApiError } from "@/services/apiClient";
import { industryService } from "@/services/industryService";
import { formatDateTime, formatPaiseToInr } from "@/utils/formatters";

export function SuperAdminPage() {
  const [overview, setOverview] = useState<Awaited<ReturnType<typeof industryService.getAdminOverview>> | null>(null);
  const [users, setUsers] = useState<Awaited<ReturnType<typeof industryService.getAdminUsers>>>([]);
  const [businesses, setBusinesses] = useState<Awaited<ReturnType<typeof industryService.getAdminBusinesses>>>([]);

  const loadData = useCallback(async () => {
    try {
      const [ov, u, b] = await Promise.all([
        industryService.getAdminOverview(),
        industryService.getAdminUsers(),
        industryService.getAdminBusinesses()
      ]);
      setOverview(ov);
      setUsers(u);
      setBusinesses(b);
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleToggleUser = async (id: string, currentActive: boolean) => {
    try {
      await industryService.toggleAdminUserStatus(id, !currentActive);
      toast.success("User status updated");
      void loadData();
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Upayog Super-Admin Portal"
        description="Platform-wide SaaS governance, organizations, businesses, subscription revenue, and system telemetry."
        badge={<Badge variant="warning">Platform Boundary</Badge>}
      />

      <div className="grid gap-4 sm:grid-cols-4">
        <MetricCard title="Registered Users" value={overview?.stats.totalUsers ?? 0} icon={Users} />
        <MetricCard title="Organizations" value={overview?.stats.totalOrganizations ?? 0} icon={ShieldAlert} />
        <MetricCard title="Active Businesses" value={overview?.stats.totalBusinesses ?? 0} icon={Building2} />
        <MetricCard
          title="Subscription Revenue"
          value={formatPaiseToInr(overview?.stats.totalSubscriptionRevenuePaise ?? 0)}
          icon={IndianRupee}
          tone="success"
        />
      </div>

      <Tabs defaultValue="businesses">
        <TabsList>
          <TabsTrigger value="businesses">Businesses ({businesses.length})</TabsTrigger>
          <TabsTrigger value="users">Users ({users.length})</TabsTrigger>
          <TabsTrigger value="audit">System Activity</TabsTrigger>
        </TabsList>

        <TabsContent value="businesses">
          <DataTable
            data={businesses}
            rowKey={(b) => b._id}
            columns={[
              { key: "name", header: "Business", render: (b) => b.name },
              { key: "type", header: "Category", render: (b) => <Badge variant="secondary">{b.businessType}</Badge> },
              { key: "loc", header: "Location", render: (b) => `${b.city}, ${b.state}` },
              { key: "status", header: "Status", render: (b) => <Badge variant="outline">{b.status}</Badge> }
            ]}
          />
        </TabsContent>

        <TabsContent value="users">
          <DataTable
            data={users}
            rowKey={(u) => u._id}
            columns={[
              {
                key: "user",
                header: "User",
                render: (u) => (
                  <div>
                    <p className="font-medium">{u.fullName}</p>
                    <p className="text-xs text-muted-foreground">{u.email} • {u.mobile}</p>
                  </div>
                )
              },
              {
                key: "role",
                header: "Scope",
                render: (u) =>
                  u.isPlatformSuperAdmin ? <Badge variant="warning">Super Admin</Badge> : <Badge variant="outline">User</Badge>
              },
              {
                key: "status",
                header: "Status",
                render: (u) => <Badge variant={u.isActive ? "success" : "destructive"}>{u.isActive ? "ACTIVE" : "SUSPENDED"}</Badge>
              },
              {
                key: "action",
                header: "Action",
                className: "text-right",
                render: (u) =>
                  !u.isPlatformSuperAdmin ? (
                    <Button size="sm" variant="outline" onClick={() => void handleToggleUser(u._id, u.isActive)}>
                      {u.isActive ? "Suspend" : "Activate"}
                    </Button>
                  ) : null
              }
            ]}
          />
        </TabsContent>

        <TabsContent value="audit">
          <DataTable
            data={overview?.recentAuditLogs ?? []}
            rowKey={(l) => l._id}
            columns={[
              { key: "time", header: "Time", render: (l) => formatDateTime(l.createdAt) },
              { key: "action", header: "Action", render: (l) => <Badge variant="outline">{l.action}</Badge> },
              { key: "resource", header: "Resource", render: (l) => l.resourceType }
            ]}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}

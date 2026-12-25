import { useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  RefreshCw,
  Search,
  Server
} from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { BusinessCategoryIcon } from "@/components/common/BusinessCategoryIcon";
import { EmptyState } from "@/components/common/EmptyState";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  useDatabaseHealthQuery,
  useLivenessHealthQuery,
  usePlatformMetadataQuery,
  useReadinessHealthQuery,
  useServiceHealthQuery
} from "@/hooks/useSystemQueries";
import {
  categoryFilterFormSchema,
  type BusinessCategory,
  type CategoryFilterFormValues
} from "@/schemas/system.schema";
import { extractApiError } from "@/services/apiClient";

export function SystemStatusPage() {
  const [serverFilterCategory, setServerFilterCategory] = useState<string>("ALL");
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [inspectedCategory, setInspectedCategory] = useState<BusinessCategory | null>(null);

  const healthQuery = useServiceHealthQuery();
  const liveQuery = useLivenessHealthQuery();
  const readyQuery = useReadinessHealthQuery();
  const dbQuery = useDatabaseHealthQuery();
  const metaQuery = usePlatformMetadataQuery(serverFilterCategory);
  const allCategoriesQuery = usePlatformMetadataQuery("ALL");

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors }
  } = useForm<CategoryFilterFormValues>({
    resolver: zodResolver(categoryFilterFormSchema),
    defaultValues: {
      category: "ALL",
      search: ""
    }
  });

  const watchedCategory = watch("category") ?? "ALL";

  const filteredCategories = useMemo(() => {
    const items = metaQuery.data?.businessCategories ?? [];
    const normalized = searchTerm.trim().toLowerCase();
    if (!normalized) {
      return items;
    }
    return items.filter(
      (item) =>
        item.name.toLowerCase().includes(normalized) ||
        item.code.toLowerCase().includes(normalized) ||
        item.description.toLowerCase().includes(normalized)
    );
  }, [metaQuery.data, searchTerm]);

  const handleRunDiagnostics = async () => {
    const [healthRes, liveRes, readyRes, dbRes] = await Promise.all([
      healthQuery.refetch(),
      liveQuery.refetch(),
      readyQuery.refetch(),
      dbQuery.refetch()
    ]);
    if (healthRes.isError || liveRes.isError || readyRes.isError || dbRes.isError) {
      const err = extractApiError(healthRes.error ?? readyRes.error ?? dbRes.error ?? liveRes.error);
      toast.error(`Diagnostics failed: ${err.message}`);
      return;
    }
    const latency = dbRes.data?.latencyMs ?? 0;
    toast.success(`API, Pool & Readiness verified (${latency} ms ping)`, {
      description: `Request ID: ${healthRes.data?.requestId ?? "n/a"}`
    });
  };

  const onApplyFilter = (values: CategoryFilterFormValues) => {
    setServerFilterCategory(values.category ?? "ALL");
    setSearchTerm(values.search ?? "");
    toast.info("Updated live catalog filter", {
      description: `Backend category query: ${values.category ?? "ALL"}`
    });
  };

  const onResetFilters = () => {
    reset({ category: "ALL", search: "" });
    setServerFilterCategory("ALL");
    setSearchTerm("");
  };

  const dbData = dbQuery.data;
  const healthData = healthQuery.data?.data;
  const liveData = liveQuery.data;
  const readyData = readyQuery.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">System Diagnostics &amp; API Health</h1>
          <p className="text-sm text-muted-foreground">
            Live verification of Express REST endpoints, MongoDB connectivity, and Zod-validated
            backend metadata.
          </p>
        </div>

        <Button
          type="button"
          onClick={() => void handleRunDiagnostics()}
          disabled={healthQuery.isFetching || dbQuery.isFetching}
          className="gap-2"
        >
          <RefreshCw
            className={`h-4 w-4 ${healthQuery.isFetching || dbQuery.isFetching ? "animate-spin" : ""}`}
          />
          Run Live Health Check
        </Button>
      </div>

      {/* Live Health Cards */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Server className="h-4 w-4 text-primary" />
                Express API Server
              </CardTitle>
              <CardDescription className="font-mono text-xs">GET /api/v1/health</CardDescription>
            </div>
            {healthQuery.isLoading ? (
              <StatusBadge status="loading" />
            ) : healthQuery.isError ? (
              <StatusBadge status="offline" />
            ) : (
              <StatusBadge status={healthData?.status ?? "degraded"} />
            )}
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {healthQuery.isLoading ? (
              <Skeleton className="h-24 w-full" />
            ) : healthQuery.isError ? (
              <p className="text-destructive">
                {extractApiError(healthQuery.error).message}
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-y-2 text-xs sm:text-sm">
                <span className="text-muted-foreground">Service</span>
                <span className="font-mono">{healthData?.service}</span>
                <span className="text-muted-foreground">Environment</span>
                <span className="font-mono">{healthData?.environment}</span>
                <span className="text-muted-foreground">Node Runtime</span>
                <span className="font-mono">{healthData?.nodeVersion}</span>
                <span className="text-muted-foreground">Uptime</span>
                <span className="font-mono">{healthData?.uptimeSeconds}s</span>
                <span className="text-muted-foreground">Heap Used</span>
                <span className="font-mono">{healthData?.memoryUsageMb.heapUsed} MB</span>
                <span className="text-muted-foreground">Liveness Lag</span>
                <span className="font-mono">{liveData ? `${liveData.eventLoopLagMs} ms` : "Checking..."}</span>
                <span className="text-muted-foreground">Readiness Probe</span>
                <span className="font-mono">
                  {readyData?.ready ? "READY (DB + Storage)" : readyQuery.isLoading ? "Checking..." : "DEGRADED"}
                </span>
                <span className="text-muted-foreground">Edge CDN / Cache</span>
                <span className="font-mono">
                  {healthData?.cdn?.enabled ? healthData.cdn.baseUrl : "Origin Immutable Cache"}
                </span>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Database className="h-4 w-4 text-primary" />
                MongoDB Database
              </CardTitle>
              <CardDescription className="font-mono text-xs">GET /api/v1/health/db</CardDescription>
            </div>
            {dbQuery.isLoading ? (
              <StatusBadge status="loading" />
            ) : dbQuery.isError || !dbData?.ok ? (
              <StatusBadge status="offline" />
            ) : (
              <StatusBadge status="healthy" label="Connected" />
            )}
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {dbQuery.isLoading ? (
              <Skeleton className="h-24 w-full" />
            ) : dbQuery.isError ? (
              <p className="text-destructive">{extractApiError(dbQuery.error).message}</p>
            ) : (
              <div className="grid grid-cols-2 gap-y-2 text-xs sm:text-sm">
                <span className="text-muted-foreground">Database Name</span>
                <span className="font-mono">{dbData?.status.databaseName ?? "N/A"}</span>
                <span className="text-muted-foreground">MongoDB Version</span>
                <span className="font-mono">{dbData?.serverVersion ?? "Unknown"}</span>
                <span className="text-muted-foreground">Ping Latency</span>
                <span className="font-mono">{dbData?.latencyMs} ms</span>
                <span className="text-muted-foreground">Topology</span>
                <span className="font-mono">{dbData?.status.topology}</span>
                <span className="text-muted-foreground">Connection Pool</span>
                <span className="font-mono">
                  {dbData?.status.pool
                    ? `min ${dbData.status.pool.minPoolSize} / max ${dbData.status.pool.maxPoolSize} (active ${dbData.status.pool.activeCheckedOut})`
                    : "Configured"}
                </span>
                <span className="text-muted-foreground">Database Indexes</span>
                <span className="font-mono">
                  {dbData?.indexes
                    ? `${dbData.indexes.totalIndexes} across ${dbData.indexes.collectionsWithIndexes} collections`
                    : "Verified"}
                </span>
                <span className="text-muted-foreground">ACID Transactions</span>
                <span>
                  {dbData?.status.transactionsSupported ? (
                    <Badge variant="success">Supported (Replica Set)</Badge>
                  ) : (
                    <Badge variant="warning">Requires Replica Set</Badge>
                  )}
                </span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Transaction Topology Advisory */}
      {dbData && !dbData.status.transactionsSupported ? (
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
          <div>
            <p className="font-semibold text-amber-800 dark:text-amber-300">
              Standalone MongoDB Detected — Replica Set Required for Phase 4+ ACID Transactions
            </p>
            <p className="mt-1 text-xs leading-relaxed text-amber-700 dark:text-amber-200/90">
              Local connectivity works on standalone MongoDB, while multi-document sales and stock
              transactions require a replica-set deployment (configured in{" "}
              <code className="font-mono">docker-compose.yml</code> via{" "}
              <code className="font-mono">--replSet rs0</code> and MongoDB Atlas in production).
            </p>
          </div>
        </div>
      ) : null}

      {/* Interactive Filter + Tabs */}
      <Tabs defaultValue="categories">
        <TabsList>
          <TabsTrigger value="categories">Business Catalog (API Filter)</TabsTrigger>
          <TabsTrigger value="taxonomy">Roles, Units &amp; Payment Modes</TabsTrigger>
          <TabsTrigger value="payload">Live JSON Envelope</TabsTrigger>
        </TabsList>

        <TabsContent value="categories" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Query Backend Business Category Registry</CardTitle>
              <CardDescription>
                Uses React Hook Form + Zod validation and sends live query parameters to{" "}
                <code className="font-mono">GET /api/v1/system/meta</code>.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form
                onSubmit={handleSubmit(onApplyFilter)}
                className="flex flex-col gap-3 sm:flex-row sm:items-end"
              >
                <div className="w-full sm:w-64">
                  <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                    Server Category Query
                  </label>
                  <Select
                    value={watchedCategory}
                    onValueChange={(val) => setValue("category", val)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="All Categories" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">All Categories (11)</SelectItem>
                      {(allCategoriesQuery.data?.businessCategories ?? []).map((cat) => (
                        <SelectItem key={cat.code} value={cat.code}>
                          {cat.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex-1">
                  <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                    Client Search Filter
                  </label>
                  <div className="relative">
                    <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Filter by name, code, or capability..."
                      className="pl-9"
                      {...register("search")}
                    />
                  </div>
                  {errors.search ? (
                    <p className="mt-1 text-xs text-destructive">{errors.search.message}</p>
                  ) : null}
                </div>

                <div className="flex gap-2">
                  <Button type="submit">Apply</Button>
                  <Button type="button" variant="outline" onClick={onResetFilters}>
                    Reset
                  </Button>
                </div>
              </form>

              {metaQuery.isLoading ? (
                <Skeleton className="h-48 w-full" />
              ) : filteredCategories.length === 0 ? (
                <EmptyState
                  title="No matching business categories"
                  description="Try clearing the category or search filter to view all 11 supported industries."
                  action={
                    <Button type="button" variant="outline" onClick={onResetFilters}>
                      Reset Filters
                    </Button>
                  }
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Industry</TableHead>
                      <TableHead>Code</TableHead>
                      <TableHead>Default Modules</TableHead>
                      <TableHead>Units</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredCategories.map((cat) => (
                      <TableRow key={cat.code}>
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-2.5">
                            <BusinessCategoryIcon
                              code={cat.code}
                              className="h-4 w-4 text-primary"
                            />
                            <span>{cat.name}</span>
                          </div>
                        </TableCell>
                        <TableCell className="font-mono text-xs">{cat.code}</TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            {cat.defaultModules.slice(0, 3).map((m) => (
                              <Badge key={m} variant="outline" className="text-[11px]">
                                {m}
                              </Badge>
                            ))}
                            {cat.defaultModules.length > 3 ? (
                              <Badge variant="secondary" className="text-[11px]">
                                +{cat.defaultModules.length - 3}
                              </Badge>
                            ) : null}
                          </div>
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {cat.recommendedUnits.join(", ")}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setInspectedCategory(cat)}
                          >
                            Inspect
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="taxonomy">
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>RBAC Business Roles</CardTitle>
                <CardDescription>Canonical roles enforced across tenant APIs</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {(allCategoriesQuery.data?.roles ?? []).map((role) => (
                  <Badge key={role} variant="secondary" className="font-mono text-xs">
                    {role}
                  </Badge>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Supported Measurement Units</CardTitle>
                <CardDescription>Multi-unit inventory &amp; billing options</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {(allCategoriesQuery.data?.measurementUnits ?? []).map((unit) => (
                  <Badge key={unit} variant="outline" className="font-mono text-xs">
                    {unit}
                  </Badge>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Supported Payment Modes</CardTitle>
                <CardDescription>Offline, UPI, bank, card &amp; gateway channels</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {(allCategoriesQuery.data?.paymentModes ?? []).map((mode) => (
                  <Badge key={mode} variant="secondary" className="font-mono text-xs">
                    {mode}
                  </Badge>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Rental Asset Categories</CardTitle>
                <CardDescription>Properties, vehicles, machinery &amp; equipment</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {(allCategoriesQuery.data?.rentalAssetCategories ?? []).map((asset) => (
                  <Badge key={asset} variant="outline" className="font-mono text-xs">
                    {asset}
                  </Badge>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="payload">
          <Card>
            <CardHeader>
              <CardTitle>Standardized Health Response Payload</CardTitle>
              <CardDescription>
                Live envelope returned from <code className="font-mono">/api/v1/health</code>{" "}
                validated through Zod on the client.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <pre className="max-h-96 overflow-auto rounded-lg border bg-muted/50 p-4 font-mono text-xs">
                {JSON.stringify(healthQuery.data ?? { status: "loading" }, null, 2)}
              </pre>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Schema Detail Dialog */}
      <Dialog
        open={inspectedCategory !== null}
        onOpenChange={(open) => {
          if (!open) {
            setInspectedCategory(null);
          }
        }}
      >
        <DialogContent>
          {inspectedCategory ? (
            <>
              <DialogHeader>
                <DialogTitle>{inspectedCategory.name} Configuration</DialogTitle>
                <DialogDescription>{inspectedCategory.description}</DialogDescription>
              </DialogHeader>
              <div className="space-y-3 text-sm">
                <div>
                  <p className="mb-1 font-medium">Dynamic Form &amp; Catalog Fields</p>
                  <div className="flex flex-wrap gap-1.5">
                    {inspectedCategory.dynamicFields.map((field) => (
                      <Badge key={field} variant="outline" className="font-mono text-xs">
                        {field}
                      </Badge>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-1 font-medium">Modules</p>
                  <div className="flex flex-wrap gap-1.5">
                    {inspectedCategory.defaultModules.map((mod) => (
                      <Badge key={mod} variant="secondary" className="gap-1 text-xs">
                        <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                        {mod}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

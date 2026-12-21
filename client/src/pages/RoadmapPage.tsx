import { StatusBadge } from "@/components/common/StatusBadge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { usePlatformMetadataQuery } from "@/hooks/useSystemQueries";

export function RoadmapPage() {
  const metaQuery = usePlatformMetadataQuery();
  const phases = metaQuery.data?.roadmapPhases ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Implementation Roadmap</h1>
        <p className="text-sm text-muted-foreground">
          Phase-by-phase engineering plan synchronized with{" "}
          <code className="font-mono">GET /api/v1/system/meta</code>.
        </p>
      </div>

      {metaQuery.isLoading ? (
        <div className="grid gap-3 md:grid-cols-2">
          {Array.from({ length: 6 }).map((_, idx) => (
            <Skeleton key={idx} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {phases.map((item) => (
            <Card key={item.phase}>
              <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
                <div>
                  <CardDescription className="font-mono text-xs">
                    PHASE {item.phase}
                  </CardDescription>
                  <CardTitle className="mt-1">{item.title}</CardTitle>
                </div>
                <StatusBadge status={item.status} />
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Verified by TypeScript, ESLint, unit/integration tests, and live UI checks before
                advancing.
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

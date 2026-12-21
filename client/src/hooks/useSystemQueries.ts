import { useQuery } from "@tanstack/react-query";
import {
  fetchDbDiagnostics,
  fetchPlatformMetadata,
  fetchServiceHealth
} from "@/services/systemService";

export const systemQueryKeys = {
  health: ["system", "health"] as const,
  db: ["system", "db"] as const,
  meta: (category?: string) => ["system", "meta", category ?? "ALL"] as const
};

export function useServiceHealthQuery() {
  return useQuery({
    queryKey: systemQueryKeys.health,
    queryFn: fetchServiceHealth,
    retry: 1,
    refetchInterval: 30000
  });
}

export function useDatabaseHealthQuery() {
  return useQuery({
    queryKey: systemQueryKeys.db,
    queryFn: fetchDbDiagnostics,
    retry: 1
  });
}

export function usePlatformMetadataQuery(category?: string) {
  return useQuery({
    queryKey: systemQueryKeys.meta(category),
    queryFn: () => fetchPlatformMetadata(category),
    staleTime: 60000
  });
}

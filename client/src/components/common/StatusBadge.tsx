import { Badge } from "@/components/ui/badge";

interface StatusBadgeProps {
  status: "healthy" | "degraded" | "loading" | "offline" | "COMPLETED" | "IN_PROGRESS" | "PLANNED";
  label?: string;
}

export function StatusBadge({ status, label }: StatusBadgeProps) {
  switch (status) {
    case "healthy":
    case "COMPLETED":
      return (
        <Badge variant="success" className="gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          {label ?? (status === "COMPLETED" ? "Completed" : "Healthy")}
        </Badge>
      );
    case "IN_PROGRESS":
    case "degraded":
    case "loading":
      return (
        <Badge variant="warning" className="gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
          {label ??
            (status === "IN_PROGRESS"
              ? "In Progress"
              : status === "loading"
                ? "Checking..."
                : "Degraded")}
        </Badge>
      );
    case "offline":
      return (
        <Badge variant="destructive" className="gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-white" />
          {label ?? "Offline"}
        </Badge>
      );
    default:
      return <Badge variant="secondary">{label ?? "Planned"}</Badge>;
  }
}

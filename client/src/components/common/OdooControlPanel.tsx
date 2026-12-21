import type { ReactNode } from "react";
import { LayoutGrid, List, Search } from "lucide-react";
import { Input } from "@/components/ui/input";

interface OdooControlPanelProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  searchValue?: string;
  onSearchChange?: (val: string) => void;
  searchPlaceholder?: string;
  viewMode?: "kanban" | "list";
  onViewModeChange?: (mode: "kanban" | "list") => void;
}

export function OdooControlPanel({
  title,
  subtitle,
  actions,
  searchValue,
  onSearchChange,
  searchPlaceholder = "Search...",
  viewMode,
  onViewModeChange
}: OdooControlPanelProps) {
  return (
    <div className="rounded-2xl border bg-card px-4 py-3.5 shadow-sm sm:px-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <h1 className="text-lg font-bold tracking-tight sm:text-xl">{title}</h1>
            {subtitle ? <p className="text-xs text-muted-foreground">{subtitle}</p> : null}
          </div>
          {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
        </div>

        {(onSearchChange || onViewModeChange) ? (
          <div className="flex items-center gap-2">
            {onSearchChange ? (
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  className="h-9 rounded-xl bg-background pl-9 text-sm"
                  value={searchValue ?? ""}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder={searchPlaceholder}
                />
              </div>
            ) : null}

            {viewMode && onViewModeChange ? (
              <div className="inline-flex rounded-xl border bg-background p-0.5">
                <button
                  type="button"
                  onClick={() => onViewModeChange("kanban")}
                  aria-label="Kanban card view"
                  className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                    viewMode === "kanban"
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <LayoutGrid className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onViewModeChange("list")}
                  aria-label="List view"
                  className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                    viewMode === "list"
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <List className="h-4 w-4" />
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

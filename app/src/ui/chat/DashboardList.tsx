import { LayoutDashboard, ExternalLink, AlertCircle } from "lucide-react";
import type { Dashboard } from "@/lib/chat/useChatStream";

interface DashboardListProps {
  dashboards: Dashboard[];
  flyMachineId: string | null | undefined;
}

export function DashboardList({ dashboards, flyMachineId }: DashboardListProps) {
  const getDashboardUrl = (name: string): string | null => {
    if (!flyMachineId) return null;
    return `https://mochi-proxy.fly.dev/${flyMachineId}/dashboard/${name}/`;
  };

  return (
    <div
      className="border-t border-border bg-surface-secondary px-4 py-3"
      data-testid="dashboard-list"
    >
      <div className="mb-2 flex items-center gap-2 text-sm font-medium text-foreground">
        <LayoutDashboard className="h-4 w-4" />
        <span>Dashboards {dashboards.length > 0 && `(${dashboards.length})`}</span>
      </div>
      {dashboards.length === 0 ? (
        <p className="text-sm text-muted">
          No dashboards yet. Ask the agent to publish a notebook as a dashboard.
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {dashboards.map((dashboard) => {
            const url = getDashboardUrl(dashboard.name);
            const hasError = dashboard.status === "error";

            if (!url) {
              return (
                <span
                  key={dashboard.id}
                  className="flex items-center gap-1.5 rounded-md bg-muted/10 px-3 py-1.5 text-sm text-muted"
                >
                  <span>{dashboard.displayName || dashboard.name}</span>
                </span>
              );
            }

            return (
              <a
                key={dashboard.id}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm transition-colors ${
                  hasError
                    ? "bg-danger/10 text-danger hover:bg-danger/20"
                    : "bg-primary/10 text-primary hover:bg-primary/20"
                }`}
                title={hasError ? dashboard.errorMessage : `Open ${dashboard.displayName || dashboard.name}`}
              >
                {hasError ? (
                  <AlertCircle className="h-3.5 w-3.5" />
                ) : (
                  <ExternalLink className="h-3.5 w-3.5" />
                )}
                <span>{dashboard.displayName || dashboard.name}</span>
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
}

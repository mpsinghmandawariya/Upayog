import { Link } from "react-router-dom";
import { EmptyState } from "@/components/common/EmptyState";
import { Button } from "@/components/ui/button";

export function NotFoundPage() {
  return (
    <div className="py-12">
      <EmptyState
        title="Page not found"
        description="The route you requested is not registered in Upayog."
        action={
          <div className="flex gap-3">
            <Button asChild>
              <Link to="/">Return Overview</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to="/system-status">System Diagnostics</Link>
            </Button>
          </div>
        }
      />
    </div>
  );
}

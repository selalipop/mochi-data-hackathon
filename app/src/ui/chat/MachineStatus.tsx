import { Spinner } from "@heroui/react";
import { AlertCircle, XCircle } from "lucide-react";

interface Machine {
  id: string;
  state: string;
  flyMachineId?: string | null;
  errorMessage?: string | null;
}

interface MachineStatusProps {
  machine: Machine;
}

export function MachineStatus({ machine }: MachineStatusProps) {
  const { state, errorMessage } = machine;

  if (state === "started") {
    return null;
  }

  return (
    <div
      className="flex items-center justify-center gap-2 border-t border-border bg-surface px-4 py-2 text-sm"
      data-testid="machine-status"
    >
      {state === "creating" && (
        <>
          <Spinner size="sm" />
          <span className="text-muted">Starting agent...</span>
        </>
      )}
      {state === "stopped" && (
        <>
          <AlertCircle className="h-4 w-4 text-warning" />
          <span className="text-muted">Agent stopped. Restarting...</span>
        </>
      )}
      {state === "error" && (
        <>
          <XCircle className="h-4 w-4 text-danger" />
          <span className="text-danger">Agent error: {errorMessage ?? "Unknown error"}</span>
        </>
      )}
      {state === "destroyed" && (
        <>
          <XCircle className="h-4 w-4 text-muted" />
          <span className="text-muted">Agent has been removed</span>
        </>
      )}
    </div>
  );
}

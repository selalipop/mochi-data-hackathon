import { cn } from "@heroui/react";
import {
  FileText,
  Terminal,
  Edit3,
  Search,
  Globe,
  FolderOpen,
  CheckCircle,
  XCircle,
  Loader2,
} from "lucide-react";

interface ToolEvent {
  type: "start" | "result";
  toolUseId: string;
  toolName: string;
  input?: unknown;
  output?: unknown;
  isError?: boolean;
  timestamp: number;
}

interface ToolUseDisplayProps {
  event: ToolEvent;
}

/**
 * Get an appropriate icon for a tool
 */
function getToolIcon(toolName: string) {
  const icons: Record<string, typeof FileText> = {
    Read: FileText,
    Write: Edit3,
    Edit: Edit3,
    Bash: Terminal,
    Grep: Search,
    Glob: FolderOpen,
    WebFetch: Globe,
    WebSearch: Globe,
  };

  return icons[toolName] ?? Terminal;
}

/**
 * Format tool input for display
 */
function formatInput(input: unknown): string {
  if (typeof input === "string") return input;
  if (typeof input === "object" && input !== null) {
    // For Read/Write/Edit, show file path
    const obj = input as Record<string, unknown>;
    if ("file_path" in obj) return String(obj.file_path);
    if ("filePath" in obj) return String(obj.filePath);
    if ("path" in obj) return String(obj.path);
    if ("command" in obj) return String(obj.command);
    if ("pattern" in obj) return String(obj.pattern);
    if ("url" in obj) return String(obj.url);
    if ("query" in obj) return String(obj.query);
    return JSON.stringify(input, null, 2);
  }
  return String(input);
}

/**
 * Format tool output for display
 */
function formatOutput(output: unknown): string {
  if (typeof output === "string") {
    // Truncate long outputs
    if (output.length > 500) {
      return output.slice(0, 500) + "...";
    }
    return output;
  }
  if (typeof output === "object" && output !== null) {
    const str = JSON.stringify(output, null, 2);
    if (str.length > 500) {
      return str.slice(0, 500) + "...";
    }
    return str;
  }
  return String(output);
}

export function ToolUseDisplay({ event }: ToolUseDisplayProps) {
  const Icon = getToolIcon(event.toolName);
  const isStart = event.type === "start";
  const isError = event.isError === true;

  return (
    <div
      className={cn(
        "rounded-lg border bg-surface px-3 py-2",
        isError ? "border-danger/50" : "border-border"
      )}
      data-testid="tool-use-display"
    >
      {/* Header */}
      <div className="flex items-center gap-2">
        <Icon className="h-4 w-4 text-muted" />
        <span className="font-mono text-sm font-medium text-foreground">
          {event.toolName}
        </span>
        <span className="flex-1" />
        {isStart ? (
          <Loader2 className="h-4 w-4 animate-spin text-accent" />
        ) : isError ? (
          <XCircle className="h-4 w-4 text-danger" />
        ) : (
          <CheckCircle className="h-4 w-4 text-success" />
        )}
      </div>

      {/* Input */}
      {isStart && event.input != null ? (
        <div className="mt-2">
          <p
            className="font-mono text-xs text-muted break-all"
            data-testid="permission-tool-input"
          >
            {formatInput(event.input)}
          </p>
        </div>
      ) : null}

      {/* Output */}
      {!isStart && event.output != null ? (
        <div className="mt-2">
          <pre
            className={cn(
              "max-h-32 overflow-auto rounded bg-default/50 p-2 font-mono text-xs",
              isError ? "text-danger" : "text-muted"
            )}
          >
            {formatOutput(event.output)}
          </pre>
        </div>
      ) : null}
    </div>
  );
}

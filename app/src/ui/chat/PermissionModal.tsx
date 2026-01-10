import { useState } from "react";
import { useConvexMutation } from "@convex-dev/react-query";
import { useMutation } from "@tanstack/react-query";
import { Button, Modal } from "@heroui/react";
import { ShieldAlert, Terminal, FileText, Edit3, Search, Globe, FolderOpen } from "lucide-react";
import { api } from "convex/_generated/api";
import type { Doc, Id } from "convex/_generated/dataModel";

interface PermissionModalProps {
  request: Doc<"permissionRequests">;
  chatId: Id<"chats">;
}

/**
 * Get an appropriate icon for a tool
 */
function getToolIcon(toolName: string) {
  const icons: Record<string, typeof Terminal> = {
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
    const obj = input as Record<string, unknown>;
    if ("file_path" in obj) return `File: ${obj.file_path}`;
    if ("filePath" in obj) return `File: ${obj.filePath}`;
    if ("path" in obj) return `Path: ${obj.path}`;
    if ("command" in obj) return `Command: ${obj.command}`;
    if ("pattern" in obj) return `Pattern: ${obj.pattern}`;
    if ("url" in obj) return `URL: ${obj.url}`;
    return JSON.stringify(input, null, 2);
  }
  return String(input);
}

export function PermissionModal({ request }: PermissionModalProps) {
  const [denialMessage, setDenialMessage] = useState("");
  const [showDenyReason, setShowDenyReason] = useState(false);

  const approveMutation = useMutation({
    mutationFn: useConvexMutation(api.permissions.approve),
  });

  const denyMutation = useMutation({
    mutationFn: useConvexMutation(api.permissions.deny),
  });

  const Icon = getToolIcon(request.toolName);
  const isPending = approveMutation.isPending || denyMutation.isPending;

  const handleApprove = () => {
    approveMutation.mutate({ requestId: request.requestId });
  };

  const handleDeny = () => {
    if (showDenyReason) {
      denyMutation.mutate({
        requestId: request.requestId,
        message: denialMessage || undefined,
      });
    } else {
      setShowDenyReason(true);
    }
  };

  const handleCancel = () => {
    setShowDenyReason(false);
    setDenialMessage("");
  };

  return (
    <Modal.Container
      isOpen={true}
      placement="center"
      isDismissable={false}
      data-testid="permission-modal"
    >
      <Modal.Dialog className="max-w-md">
        <Modal.Header>
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-warning" />
            <Modal.Heading>Permission Required</Modal.Heading>
          </div>
        </Modal.Header>

        <Modal.Body>
          <p className="text-muted">
            The agent wants to use a tool that requires your permission:
          </p>

          <div className="mt-4 rounded-lg border border-border bg-surface p-3">
            <div className="flex items-center gap-2">
              <Icon className="h-5 w-5 text-foreground" />
              <span
                className="font-mono font-medium text-foreground"
                data-testid="permission-tool-name"
              >
                {request.toolName}
              </span>
            </div>
            {request.toolInput && (
              <pre
                className="mt-2 max-h-40 overflow-auto rounded bg-default/50 p-2 font-mono text-xs text-muted"
                data-testid="permission-tool-input"
              >
                {formatInput(request.toolInput)}
              </pre>
            )}
          </div>

          {showDenyReason && (
            <div className="mt-4">
              <label className="mb-2 block text-sm font-medium text-foreground">
                Reason for denial (optional)
              </label>
              <textarea
                value={denialMessage}
                onChange={(e) => setDenialMessage(e.target.value)}
                placeholder="Explain why you're denying this action..."
                rows={3}
                className="w-full resize-none rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-muted focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
              />
            </div>
          )}
        </Modal.Body>

        <Modal.Footer>
          {showDenyReason ? (
            <>
              <Button variant="secondary" onPress={handleCancel} isDisabled={isPending}>
                Cancel
              </Button>
              <Button
                className="bg-danger text-danger-foreground"
                onPress={handleDeny}
                isDisabled={isPending}
                data-testid="permission-deny"
              >
                Confirm Deny
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="secondary"
                onPress={handleDeny}
                isDisabled={isPending}
                data-testid="permission-deny"
              >
                Deny
              </Button>
              <Button
                onPress={handleApprove}
                isDisabled={isPending}
                data-testid="permission-approve"
              >
                Approve
              </Button>
            </>
          )}
        </Modal.Footer>
      </Modal.Dialog>
    </Modal.Container>
  );
}

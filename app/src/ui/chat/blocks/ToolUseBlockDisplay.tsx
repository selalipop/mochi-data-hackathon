import { useState } from "react";
import { ChevronDown, ChevronRight, Wrench } from "lucide-react";
import Editor, { type Monaco } from "@monaco-editor/react";
import type { editor } from "monaco-editor";
import type { ToolUseBlock } from "@/lib/chat/useChatStream";

function getLanguageFromPath(filePath: string): string {
  const ext = filePath.split(".").pop()?.toLowerCase();
  const langMap: Record<string, string> = {
    ts: "typescript",
    tsx: "typescript",
    js: "javascript",
    jsx: "javascript",
    json: "json",
    md: "markdown",
    py: "python",
    css: "css",
    html: "html",
    yaml: "yaml",
    yml: "yaml",
    sh: "shell",
    bash: "shell",
    sql: "sql",
    go: "go",
    rs: "rust",
    ipynb: "json",
  };
  return langMap[ext ?? ""] ?? "plaintext";
}

interface ToolUseBlockDisplayProps {
  block: ToolUseBlock;
  isComplete: boolean;
}

export function ToolUseBlockDisplay({
  block,
  isComplete,
}: ToolUseBlockDisplayProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const isWriteTool = block.name === "Write";
  const writeInput = isWriteTool
    ? (block.input as { file_path?: string; content?: string })
    : null;
  const hasContent = writeInput?.content !== undefined;

  return (
    <div className="rounded border border-warning/20 bg-warning/5">
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-warning hover:bg-warning/10"
      >
        {isExpanded ? (
          <ChevronDown className="h-4 w-4" />
        ) : (
          <ChevronRight className="h-4 w-4" />
        )}
        <Wrench className="h-4 w-4" />
        <span className="font-medium">{block.name}</span>
        {!isComplete && (
          <span className="ml-auto text-xs opacity-70">Running...</span>
        )}
      </button>
      {isExpanded && (
        <div className="border-t border-warning/20 px-3 py-2">
          {isWriteTool && hasContent ? (
            <div className="text-xs text-muted">
              <div className="mb-1 font-medium">File: {writeInput.file_path}</div>
              <Editor
                height="300px"
                theme="vs-dark"
                options={{
                  readOnly: true,
                  minimap: { enabled: false },
                  scrollBeyondLastLine: false,
                  fontSize: 12,
                  wordWrap: "on",
                }}
                onMount={(
                  editorInstance: editor.IStandaloneCodeEditor,
                  monaco: Monaco,
                ) => {
                  const filePath = writeInput.file_path ?? "file.txt";
                  const model = monaco.editor.createModel(
                    writeInput.content ?? "",
                    getLanguageFromPath(filePath),
                    monaco.Uri.file(filePath),
                  );
                  editorInstance.setModel(model);
                }}
              />
            </div>
          ) : (
            <div className="text-xs text-muted">
              <div className="mb-1 font-medium">Input:</div>
              <pre className="overflow-x-auto whitespace-pre-wrap rounded bg-default/10 p-2">
                {JSON.stringify(block.input, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

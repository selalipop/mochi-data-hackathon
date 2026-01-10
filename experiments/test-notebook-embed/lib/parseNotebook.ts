import { readFileSync } from "fs";
import { JSDOM } from "jsdom";

// Types for our notebook definition
export interface CellDefinition {
  id: number;
  body: string;
  inputs: string[];
  outputs: string[];
  output: string | null;
  autodisplay: boolean;
  autoview: boolean;
  automutable: boolean;
  mode: string;
  value: string;
  pinned: boolean;
  hidden: boolean;
}

export interface NotebookDefinition {
  title: string;
  theme: string;
  cells: CellDefinition[];
}

// We need to dynamically import notebook-kit since it's ESM
let notebookKit: {
  deserialize: (html: string, options?: { parser?: DOMParser }) => any;
  transpile: (cell: any, options?: any) => any;
} | null = null;

async function getNotebookKit() {
  if (!notebookKit) {
    const kit = await import("@observablehq/notebook-kit");
    notebookKit = kit;
  }
  return notebookKit;
}

export async function parseNotebook(htmlPath: string): Promise<NotebookDefinition> {
  const html = readFileSync(htmlPath, "utf-8");
  const kit = await getNotebookKit();

  // Use JSDOM for parsing since we're on the server
  const dom = new JSDOM();
  const parser = new dom.window.DOMParser();

  const notebook = kit.deserialize(html, { parser });

  const cells: CellDefinition[] = [];

  for (const cell of notebook.cells) {
    // Handle SQL cells specially - convert to JS that uses injected data
    let processedCell = { ...cell };

    if (cell.mode === "sql" && cell.output) {
      // Convert SQL cell to a JS cell that displays the injected data
      processedCell = {
        ...cell,
        mode: "js",
        value: `Inputs.table(${cell.output})`,
      };
    }

    const transpiled = kit.transpile(processedCell, { resolveFiles: false });

    cells.push({
      id: cell.id,
      body: transpiled.body,
      inputs: transpiled.inputs || [],
      outputs: transpiled.outputs || [],
      output: transpiled.output || cell.output || null,
      autodisplay: transpiled.autodisplay ?? false,
      autoview: transpiled.autoview ?? false,
      automutable: transpiled.automutable ?? false,
      mode: cell.mode,
      value: cell.value,
      pinned: cell.pinned ?? false,
      hidden: cell.hidden ?? false,
    });
  }

  return {
    title: notebook.title || "Untitled",
    theme: notebook.theme || "air",
    cells,
  };
}

// Synchronous version for getStaticProps (pre-parse)
export function parseNotebookSync(htmlPath: string): string {
  // Return the raw HTML for client-side parsing
  return readFileSync(htmlPath, "utf-8");
}

import { readFileSync } from "fs";
import { JSDOM } from "jsdom";

interface Cell {
  id: number;
  mode: string;
  value: string;
  output?: string;
  pinned?: boolean;
  hidden?: boolean;
}

interface Notebook {
  title: string;
  theme: string;
  cells: Cell[];
}

interface TranspiledCell {
  body: string;
  inputs: string[];
  outputs: string[];
  output?: string;
  autodisplay: boolean;
  autoview: boolean;
  automutable: boolean;
}

// Observable theme CSS (minimal subset for tables)
const OBSERVABLE_CSS = `
:root {
  --sans-serif: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  --mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  --background: #fff;
  --foreground: #1b1e23;
  --muted: #6e7781;
  --border: #d0d7de;
  --link: #0969da;
}

* { box-sizing: border-box; }

body {
  font-family: var(--sans-serif);
  background: var(--background);
  color: var(--foreground);
  line-height: 1.6;
  margin: 0;
  padding: 20px;
}

main {
  max-width: 900px;
  margin: 0 auto;
}

h1 { font-size: 2rem; margin-bottom: 1rem; border-bottom: 1px solid var(--border); padding-bottom: 0.5rem; }
h2 { font-size: 1.5rem; margin-top: 2rem; }

.observablehq--cell { margin: 1rem 0; }
.observablehq--cell.hidden { display: none; }

.observablehq--error {
  color: #cf222e;
  background: #ffebe9;
  border: 1px solid #ff8182;
  border-radius: 6px;
  padding: 12px;
}

.observablehq--inspect { display: block; }

table {
  border-collapse: collapse;
  width: 100%;
  font-size: 14px;
}

th, td {
  border: 1px solid var(--border);
  padding: 8px 12px;
  text-align: left;
}

th { background: #f6f8fa; font-weight: 600; }
tr:nth-child(even) { background: #f9fafb; }
tr:hover { background: #f0f3f6; }

.markdown h1 { font-size: 1.5rem; border: none; }
.markdown h2 { font-size: 1.25rem; }
.markdown p { margin: 0.5rem 0; }
`;

/**
 * Renders a notebook to complete HTML with data injected.
 * This mimics what notebook-kit's Vite plugin does in observable.js
 */
export async function renderNotebook(
  notebookPath: string,
  data: Record<string, unknown>
): Promise<string> {
  const html = readFileSync(notebookPath, "utf-8");

  // Dynamically import notebook-kit
  const { deserialize, transpile } = await import("@observablehq/notebook-kit");

  // Parse notebook HTML using JSDOM
  const dom = new JSDOM();
  const parser = new dom.window.DOMParser();
  const notebook: Notebook = deserialize(html, { parser });

  // Track which data keys we have
  const dataKeys = new Set(Object.keys(data));

  // Build cell definitions
  const cellDefinitions: string[] = [];

  for (const cell of notebook.cells) {
    // For SQL cells with injected data, create a display cell
    if (cell.mode === "sql" && cell.output && dataKeys.has(cell.output)) {
      cellDefinitions.push(`
    // SQL cell ${cell.id}: display ${cell.output}
    main.variable({
      fulfilled(value) {
        const el = document.getElementById("cell-${cell.id}");
        if (el) { el.innerHTML = ""; el.appendChild(value); }
      },
      rejected(error) {
        const el = document.getElementById("cell-${cell.id}");
        if (el) el.innerHTML = '<div class="observablehq--error">' + error + '</div>';
      }
    }).define("_display_${cell.id}", ["Inputs", "${cell.output}"], (Inputs, data) => Inputs.table(data));`);
      continue;
    }

    // Skip SQL cells without data (they would fail)
    if (cell.mode === "sql") {
      continue;
    }

    // Transpile regular cells
    const transpiled: TranspiledCell = transpile(cell, { resolveFiles: false });

    const varName = transpiled.output || `_cell_${cell.id}`;
    const observer = transpiled.autodisplay
      ? `{
      fulfilled(value) {
        const el = document.getElementById("cell-${cell.id}");
        if (!el) return;
        el.innerHTML = "";
        if (value instanceof Element || value instanceof Text) {
          el.appendChild(value);
        } else if (value != null) {
          const span = document.createElement("span");
          span.className = "observablehq--inspect";
          span.textContent = String(value);
          el.appendChild(span);
        }
      },
      rejected(error) {
        const el = document.getElementById("cell-${cell.id}");
        if (el) el.innerHTML = '<div class="observablehq--error">' + error + '</div>';
      }
    }`
      : "true"; // silent observer

    cellDefinitions.push(`
    // Cell ${cell.id}: ${cell.mode}
    main.variable(${observer}).define(${JSON.stringify(varName)}, ${JSON.stringify(transpiled.inputs)}, ${escapeScript(transpiled.body)});`);
  }

  // Build data injection code
  const dataInjection = Object.entries(data)
    .map(
      ([name, value]) =>
        `    main.define(${JSON.stringify(name)}, [], () => (${JSON.stringify(value)}));`
    )
    .join("\n");

  // Generate complete HTML
  const outputHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(notebook.title || "Notebook")}</title>
  <style>${OBSERVABLE_CSS}</style>
</head>
<body>
  <main>
    <h1>${escapeHtml(notebook.title || "Notebook")}</h1>
${notebook.cells
  .map(
    (cell) => `    <div id="cell-${cell.id}" class="observablehq observablehq--cell${cell.hidden ? " hidden" : ""}"></div>`
  )
  .join("\n")}
  </main>
  <script type="module">
    import { Runtime } from "https://esm.sh/@observablehq/runtime@6";
    import * as Inputs from "https://esm.sh/@observablehq/inputs@0.12";

    const runtime = new Runtime();
    const main = runtime.module();

    // Standard library
    main.define("Inputs", [], () => Inputs);

    // Injected data
${dataInjection}

    // Cell definitions
${cellDefinitions.join("\n")}
  </script>
</body>
</html>`;

  return outputHtml;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeScript(str: string): string {
  return str.replace(/<\/script>/gi, "<\\/script>");
}

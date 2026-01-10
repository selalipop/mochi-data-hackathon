"use client";
import { useEffect, useRef, useState } from "react";
import type { NotebookDefinition } from "./parseNotebook";

interface Props {
  notebook: NotebookDefinition;
  data?: Record<string, unknown>;
}

// Custom observer that mimics notebook-kit's observe() behavior
function createObserver(root: HTMLElement, autodisplay: boolean) {
  return {
    pending() {
      // Clear on pending if there was an error
    },
    fulfilled(value: unknown) {
      if (autodisplay && value !== undefined) {
        // Clear previous content
        while (root.lastChild) root.lastChild.remove();
        // Display the value
        if (value instanceof Element || value instanceof Text) {
          root.appendChild(value);
        } else if (value !== null && value !== undefined) {
          const node = document.createElement("span");
          node.className = "observablehq--inspect";
          node.textContent = String(value);
          root.appendChild(node);
        }
      }
    },
    rejected(error: Error) {
      console.error(error);
      while (root.lastChild) root.lastChild.remove();
      const node = document.createElement("div");
      node.className = "observablehq--error";
      node.textContent = String(error);
      root.appendChild(node);
    },
  };
}

export function NotebookRenderer({ notebook, data = {} }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    let cleanup: (() => void) | undefined;

    const initRuntime = async () => {
      try {
        // Use @observablehq/runtime directly (notebook-kit/runtime has npm: imports that break Webpack)
        const { Runtime } = await import("@observablehq/runtime");
        const Inputs = await import("@observablehq/inputs");

        // Create runtime and module
        const runtime = new Runtime();
        const main = runtime.module();

        // Define standard library
        main.define("Inputs", [], () => Inputs);

        // Track which data variables we've injected
        const injectedDataKeys = new Set(Object.keys(data));

        // Inject provided data as variables
        for (const [name, value] of Object.entries(data)) {
          main.define(name, [], () => value);
        }

        // Render each cell
        for (const cell of notebook.cells) {
          const cellEl = document.getElementById(`cell-${cell.id}`);
          if (!cellEl) continue;

          try {
            // For SQL cells whose output is already provided as data,
            // just render a table display cell
            if (cell.output && injectedDataKeys.has(cell.output) && cell.mode === "sql") {
              const observer = createObserver(cellEl, true);
              main.variable(observer).define(
                `_display_${cell.id}`,
                ["Inputs", cell.output],
                (Inputs: any, tableData: unknown) => Inputs.table(tableData)
              );
              continue;
            }

            // Create function from transpiled body string
            // eslint-disable-next-line no-new-func
            const bodyFn = new Function(`return ${cell.body}`)();

            // Define the cell with autodisplay observer
            const observer = createObserver(cellEl, cell.autodisplay);
            const name = cell.output || `_cell_${cell.id}`;
            main.variable(observer).define(name, cell.inputs, bodyFn);
          } catch (err) {
            console.error(`Error defining cell ${cell.id}:`, err);
            cellEl.innerHTML = `<div class="error">Error: ${err}</div>`;
          }
        }

        cleanup = () => {
          runtime.dispose();
        };
      } catch (err) {
        console.error("Failed to initialize runtime:", err);
        setError(err instanceof Error ? err.message : String(err));
      }
    };

    initRuntime();

    return () => {
      cleanup?.();
    };
  }, [notebook, data]);

  if (error) {
    return <div className="error">Failed to load notebook: {error}</div>;
  }

  return (
    <div ref={containerRef} className={`notebook theme-${notebook.theme}`}>
      <h1 className="notebook-title">{notebook.title}</h1>
      <div className="notebook-cells">
        {notebook.cells.map((cell) => (
          <div key={cell.id} className="cell-container">
            {cell.pinned && (
              <pre className="cell-source">
                <code className={`language-${cell.mode}`}>{cell.value}</code>
              </pre>
            )}
            <div
              id={`cell-${cell.id}`}
              className={`observablehq observablehq--cell ${
                cell.hidden ? "hidden" : ""
              }`}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

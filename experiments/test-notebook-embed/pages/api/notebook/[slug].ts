import type { NextApiRequest, NextApiResponse } from "next";
import { spawn } from "child_process";
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from "fs";
import path from "path";
import postgres from "postgres";

// Mock data for testing when DB is unavailable
const mockData = {
  top_characters: [
    {
      id: "1",
      preferred_name: "Momo",
      description_preview: "A kind, intelligent student...",
      total_word_count: 62415912,
      created_at: "2023-12-08T15:19:30.336Z",
    },
    {
      id: "2",
      preferred_name: "Ochaco",
      description_preview: "A kind-hearted hero in training...",
      total_word_count: 61125587,
      created_at: "2024-04-26T10:49:28.803Z",
    },
    {
      id: "3",
      preferred_name: "Mina",
      description_preview: "A fun-loving girl with pink skin...",
      total_word_count: 54449058,
      created_at: "2023-12-13T21:18:29.498Z",
    },
  ],
  recent_messages: [
    {
      id: "1",
      conversation_id: 711428,
      content_preview: "Hello there...",
      created_at: "2025-12-15T10:11:03.720Z",
      ai_generated: true,
      model_id: "claude",
    },
    {
      id: "2",
      conversation_id: 709631,
      content_preview: "How are you...",
      created_at: "2025-12-15T10:11:02.630Z",
      ai_generated: true,
      model_id: "claude",
    },
  ],
};

/**
 * Transform notebook HTML to replace SQL cells with data injection cells.
 * This modifies the notebook before building so Vite can process it.
 */
function transformNotebookWithData(
  notebookHtml: string,
  data: Record<string, unknown>
): string {
  // Simple regex-based transformation of SQL cells to JS cells with data
  let transformed = notebookHtml;

  for (const [outputName, value] of Object.entries(data)) {
    // Match SQL script tags with this output name and replace with JS
    const sqlRegex = new RegExp(
      `<script\\s+type=["']application/sql["'][^>]*output=["']${outputName}["'][^>]*>[\\s\\S]*?</script>`,
      "gi"
    );

    const replacement = `<script type="module" output="${outputName}">
(${JSON.stringify(value)})
</script>`;

    transformed = transformed.replace(sqlRegex, replacement);
  }

  return transformed;
}

/**
 * Run notebooks build command and return the built HTML
 */
async function buildNotebook(
  tempDir: string,
  inputFile: string
): Promise<string> {
  return new Promise((resolve, reject) => {
    const notebooksPath = path.join(
      process.cwd(),
      "node_modules",
      ".bin",
      "notebooks"
    );

    const outDir = path.join(tempDir, "dist");

    // Run from project directory with tempDir as root
    // The inputFile should be just the filename, not a path
    const child = spawn(notebooksPath, [
      "build",
      "--root",
      tempDir,
      "--out",
      outDir,
      "--no-minify",
      "--",
      inputFile,
    ], {
      cwd: process.cwd(),  // Run from project dir, not temp dir
      env: { ...process.env },
    });

    let stderr = "";
    child.stderr.on("data", (data) => {
      stderr += data.toString();
    });

    child.on("error", (err) => {
      reject(new Error(`Failed to start notebooks build: ${err.message}`));
    });

    child.on("exit", (code) => {
      if (code !== 0) {
        reject(new Error(`notebooks build failed with code ${code}: ${stderr}`));
        return;
      }

      // Read the built HTML file
      const builtHtmlPath = path.join(outDir, path.basename(inputFile));
      if (!existsSync(builtHtmlPath)) {
        reject(new Error(`Built file not found: ${builtHtmlPath}`));
        return;
      }

      const html = readFileSync(builtHtmlPath, "utf-8");
      resolve(html);
    });
  });
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  const { slug } = req.query;

  if (typeof slug !== "string") {
    res.status(400).send("Invalid slug");
    return;
  }

  // Fetch data from database
  let data: Record<string, unknown> = {};
  try {
    const sql = postgres(
      process.env.POSTGRES_URL ||
        "postgresql://postgres:cyp6pmq0CPY1gnakqn@localhost/spellbound"
    );

    const topCharacters = await sql`
      SELECT
        id,
        preferred_name,
        SUBSTRING(description, 1, 100) AS description_preview,
        total_word_count,
        created_at
      FROM character
      WHERE visibility = 'public'
      ORDER BY total_word_count DESC
      LIMIT 10
    `;
    data.top_characters = topCharacters;

    const recentMessages = await sql`
      SELECT
        id,
        conversation_id,
        SUBSTRING(array_to_string(content, ' '), 1, 200) AS content_preview,
        created_at,
        ai_generated,
        model_id
      FROM messages
      WHERE delete_reason IS NULL
      ORDER BY created_at DESC
      LIMIT 10
    `;
    data.recent_messages = recentMessages;

    await sql.end();
  } catch (dbError) {
    console.warn("Database unavailable, using mock data:", dbError);
    data = mockData;
  }

  // Serialize data to convert Date objects to ISO strings
  const serializedData = JSON.parse(JSON.stringify(data));

  // Create temp directory WITHIN the project for notebook build
  // This avoids relative path issues when Vite calculates output paths
  const tempDir = path.join(
    process.cwd(),
    ".notebook-build-tmp",
    `${Date.now()}-${Math.random().toString(36).slice(2)}`
  );
  mkdirSync(tempDir, { recursive: true });

  try {
    // Read and transform notebook
    const notebookPath = path.join(process.cwd(), "notebooks", `${slug}.html`);
    const notebookContent = readFileSync(notebookPath, "utf-8");

    // Transform SQL cells to JS cells with injected data
    const transformedContent = transformNotebookWithData(
      notebookContent,
      serializedData
    );

    // Write transformed notebook to temp dir
    const tempNotebookPath = path.join(tempDir, `${slug}.html`);
    writeFileSync(tempNotebookPath, transformedContent);

    // Build using notebooks CLI - pass full path to the temp notebook file
    const html = await buildNotebook(tempDir, tempNotebookPath);

    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.status(200).send(html);
  } catch (error) {
    console.error("Error building notebook:", error);
    res.status(500).send(`Error building notebook: ${error}`);
  } finally {
    // Clean up temp directory
    try {
      rmSync(tempDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors
    }
  }
}

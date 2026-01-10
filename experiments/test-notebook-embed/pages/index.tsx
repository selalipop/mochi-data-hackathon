import Link from "next/link";
import { GetStaticProps } from "next";
import { readdirSync } from "fs";
import path from "path";

interface Props {
  notebooks: string[];
}

export default function Home({ notebooks }: Props) {
  return (
    <div className="container">
      <h1>Observable Notebooks</h1>
      <p>Select a notebook to view:</p>
      <ul>
        {notebooks.map((name) => (
          <li key={name}>
            <Link href={`/notebook/${name}`}>{name}</Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export const getStaticProps: GetStaticProps = async () => {
  const notebooksDir = path.join(process.cwd(), "notebooks");

  try {
    const files = readdirSync(notebooksDir);
    const notebooks = files
      .filter((f) => f.endsWith(".html"))
      .map((f) => f.replace(".html", ""));

    return {
      props: { notebooks },
    };
  } catch {
    return {
      props: { notebooks: [] },
    };
  }
};

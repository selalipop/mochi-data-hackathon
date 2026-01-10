import { useRouter } from "next/router";

export default function NotebookPage() {
  const router = useRouter();
  const { slug } = router.query;

  if (!slug || typeof slug !== "string") {
    return <div>Loading...</div>;
  }

  return (
    <div style={{ width: "100%", height: "100vh", margin: 0, padding: 0 }}>
      <iframe
        src={`/api/notebook/${slug}`}
        style={{
          width: "100%",
          height: "100%",
          border: "none",
        }}
        title={`Notebook: ${slug}`}
      />
    </div>
  );
}

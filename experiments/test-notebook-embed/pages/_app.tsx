import type { AppProps } from "next/app";
import "@/styles/notebook.css";

export default function App({ Component, pageProps }: AppProps) {
  return <Component {...pageProps} />;
}

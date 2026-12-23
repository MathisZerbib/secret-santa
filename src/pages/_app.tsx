import "../styles/globals.css";
import { AppProps } from "next/app";
import Head from "next/head";
import { useEffect } from "react";
import { installPageTransitions } from "@/components/pwa/pageTransitions";
import { Caprasimo, Figtree } from "next/font/google";
import Provider from "@/components/provider";
import { Toaster } from "@/components/ui/toaster";

const display = Caprasimo({ subsets: ["latin", "latin-ext"], weight: "400", variable: "--font-display", display: "swap" });
const sans = Figtree({ subsets: ["latin", "latin-ext"], variable: "--font-sans", display: "swap" });

export default function MyApp({ Component, pageProps, router }: AppProps) {
  useEffect(installPageTransitions, []);
  useEffect(() => { document.documentElement.dataset.path = window.location.pathname; }, [router.asPath]);
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch((e) => console.warn("SW", e));
    }
  }, []);

  return (
    <Provider>
      <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <title>Secret Santa</title>
      </Head>
      {/* Variables sur :root pour que les fenêtres <dialog> et les toasts en profitent aussi. */}
      <style jsx global>{`:root { --font-display: ${display.style.fontFamily}; --font-sans: ${sans.style.fontFamily}; } body { font-family: var(--font-sans), system-ui, sans-serif; }`}</style>
      <Component {...pageProps} />
      <Toaster />
    </Provider>
  );
}

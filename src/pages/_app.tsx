import "@mantine/core/styles.css";
import "../styles/globals.css";
import { AppProps } from "next/app";
import Provider from "@/components/provider";
import { motion, AnimatePresence } from "framer-motion";
import { Bodoni_Moda, Manrope } from "next/font/google";
import { useRouter } from "next/router";
import { useEffect } from "react";
import Head from "next/head";
import { Toaster } from "@/components/ui/toaster";

const display = Bodoni_Moda({ subsets: ["latin"], style: ["normal", "italic"], weight: ["400", "700"], variable: "--font-display", display: "swap" });
const sans = Manrope({ subsets: ["latin"], variable: "--font-sans", display: "swap" });

export default function MyApp({ Component, pageProps }: AppProps) {
  const router = useRouter();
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
      <div className={`${display.variable} ${sans.variable} pwa-root min-h-[100dvh] w-full min-w-0 text-santa-ink`}>
        {/* Transitions douces entre les écrans */}
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={router.asPath.split("?")[0]}
            className="w-full min-w-0"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}
          >
            <Component {...pageProps} />
          </motion.div>
        </AnimatePresence>
      </div>
      <Toaster />
    </Provider>
  );
}

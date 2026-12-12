import "../app/globals.css";
import { AppProps } from "next/app";
import dynamic from "next/dynamic";
import Provider from "@/components/provider";
import { motion, AnimatePresence } from "framer-motion";
import { Bodoni_Moda, Manrope } from "next/font/google";
import { useRouter } from "next/router";
import { useEffect } from "react";
import type { NextPage } from "next";
import Head from "next/head";
import { Toaster } from "@/components/ui/toaster";

// Chargé à la demande : three.js n'alourdit plus les pages de la PWA.
const ShaderBackground = dynamic(() => import("@/components/ShaderBackground"), { ssr: false });

const display = Bodoni_Moda({ subsets: ["latin"], variable: "--font-display", display: "swap" });
const sans = Manrope({ subsets: ["latin"], variable: "--font-sans", display: "swap" });

/** Les pages de la PWA déclarent `Page.pwa = true` : pas de fond shader (trop lourd sur mobile). */
type PageWithFlag = NextPage & { pwa?: boolean };

function MyApp({ Component, pageProps }: AppProps & { Component: PageWithFlag }) {
  const router = useRouter();
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch((e) => console.warn("SW", e));
    }
  }, []);

  if (Component.pwa) {
    return (
      <Provider>
        <Head>
          <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
          <title>Secret Santa</title>
        </Head>
        <div className={`${display.variable} ${sans.variable} pwa-root min-h-[100dvh] text-santa-ink`}>
          {/* Transitions douces entre les écrans */}
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={router.asPath.split("?")[0]}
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

  return (
    <Provider>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1.5, ease: "easeInOut" }}
      >
        <div className="relative min-h-screen overflow-hidden">
          {/* Shader background with smooth fade-in */}
          <motion.div
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1.5, ease: "easeInOut" }}
          >
            <ShaderBackground />
          </motion.div>

          {/* Main content */}
          <div className="relative z-10">
            <Component {...pageProps} />
          </div>
        </div>
      </motion.div>
    </Provider>
  );
}

export default MyApp;

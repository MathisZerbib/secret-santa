import "../app/globals.css";
import { AppProps } from "next/app";
import dynamic from "next/dynamic";
import Provider from "@/components/provider";
import { motion } from "framer-motion";
import { useEffect } from "react";
import type { NextPage } from "next";
import Head from "next/head";
import { Toaster } from "@/components/ui/toaster";

// Chargé à la demande : three.js n'alourdit plus les pages de la PWA.
const ShaderBackground = dynamic(() => import("@/components/ShaderBackground"), { ssr: false });

/** Les pages de la PWA déclarent `Page.pwa = true` : pas de fond shader (trop lourd sur mobile). */
type PageWithFlag = NextPage & { pwa?: boolean };

function MyApp({ Component, pageProps }: AppProps & { Component: PageWithFlag }) {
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
        <Component {...pageProps} />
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

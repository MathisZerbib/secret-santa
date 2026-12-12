import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { useSession } from "next-auth/react";
import { Home, Gift, User, ChevronLeft } from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { Spinner } from "./ui";

const TABS = [
  { href: "/accueil", label: "Accueil", icon: Home, match: ["/accueil"] },
  { href: "/evenements", label: "Mes Secret Santa", icon: Gift, match: ["/evenements"] },
  { href: "/profil", label: "Profil", icon: User, match: ["/profil", "/wishlist"] },
];

interface Props {
  title?: string;
  back?: string | boolean;
  /** Page accessible sans connexion. */
  publicPage?: boolean;
  hideTabs?: boolean;
  /** Étend les tableaux de bord sur desktop tout en gardant les formulaires compacts. */
  wide?: boolean;
  action?: React.ReactNode;
  /** Contenu plein cadre au-dessus de l'en-tête (ex. héros velours). */
  top?: React.ReactNode;
  children: React.ReactNode;
}

export default function AppShell({ title, back, publicPage, hideTabs, wide, action, top, children }: Props) {
  const router = useRouter();
  const { status } = useSession();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 4);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  useEffect(() => {
    if (!publicPage && status === "unauthenticated") {
      router.replace(`/connexion?callbackUrl=${encodeURIComponent(router.asPath)}`);
    }
  }, [publicPage, status, router]);

  const ready = publicPage || status === "authenticated";

  return (
    <div className="min-h-[100dvh]">
      {top}
      {title !== undefined && (
        <header className={`sticky top-0 z-20 bg-[#f6efe7]/90 pt-[env(safe-area-inset-top)] backdrop-blur-xl backdrop-saturate-150 transition-shadow ${scrolled ? "shadow-[0_1px_0_rgba(120,20,30,0.10),0_8px_24px_-16px_rgba(120,20,30,0.35)]" : ""}`}>
          <div className="mx-auto flex h-16 max-w-lg items-center gap-2 px-4">
            {back ? (
              <button
                aria-label="Retour"
                onClick={() => (typeof back === "string" ? router.push(back) : router.back())}
                className="glass-light -ml-1 rounded-full p-2"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            ) : null}
            <h1 className="font-display flex-1 truncate text-[26px] leading-none">{title}</h1>
            {action}
          </div>
        </header>
      )}
      <main className={cn("mx-auto px-4 pt-4 md:px-8", wide ? "max-w-6xl" : "max-w-lg", hideTabs ? "pb-10" : "pb-32")}>{ready ? children : <Spinner />}</main>
      {!hideTabs && !publicPage && (
        <nav className="fixed inset-x-0 bottom-0 z-30 px-5 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <div className="glass-light mx-auto grid max-w-sm grid-cols-3 rounded-full p-1.5">
            {TABS.map((t) => {
              const active = t.match.some((m) => router.pathname.startsWith(m));
              const Icon = t.icon;
              return (
                <Link
                  key={t.href}
                  href={t.href}
                  className={cn(
                    "relative flex flex-col items-center gap-0.5 rounded-full py-2 text-[10.5px] font-bold transition",
                    active ? "text-white" : "text-santa-ink/50"
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="tab-pill"
                      className="absolute inset-0 rounded-full bg-gradient-to-b from-[#d0202f] to-santa-dark shadow-[0_6px_16px_-6px_rgba(122,10,20,0.8)]"
                      transition={{ type: "spring", stiffness: 400, damping: 32 }}
                    />
                  )}
                  <Icon className="relative h-5 w-5" strokeWidth={active ? 2.4 : 1.9} />
                  <span className="relative">{t.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}

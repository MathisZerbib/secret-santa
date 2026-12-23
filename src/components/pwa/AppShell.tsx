import React, { useEffect } from "react";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { useSession } from "next-auth/react";
import { ChevronLeft, Gift, Heart, Home, User } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Mood } from "@/lib/secret-santa/occasions";
import { useSetMood } from "./mood";
import { AmazonNote } from "./PaidNote";
import { Spinner, prefetchApi } from "./ui";

const TABS = [
  { href: "/accueil", label: "Accueil", icon: Home },
  { href: "/evenements", label: "Groupes", icon: Gift },
  { href: "/wishlist", label: "Envies", icon: Heart },
  { href: "/profil", label: "Profil", icon: User },
];

interface Props {
  title?: string;
  back?: string;
  /** Page accessible sans connexion. */
  publicPage?: boolean;
  hideTabs?: boolean;
  /** Largeur de lecture (formulaires) au lieu de la grille complète. */
  narrow?: boolean;
  action?: React.ReactNode;
  /** Contenu plein cadre, au-dessus de la page. */
  top?: React.ReactNode;
  children?: React.ReactNode;
  /** Ambiance du groupe affiché ; sans valeur, celle de la page d'avant reste. */
  mood?: Mood;
}

export default function AppShell({ title, back, publicPage, hideTabs, narrow, action, top, children, mood }: Props) {
  useSetMood(mood);
  const router = useRouter();
  const { status } = useSession();
  useEffect(() => {
    if (!publicPage && status === "unauthenticated") router.replace(`/connexion?callbackUrl=${encodeURIComponent(router.asPath)}`);
  }, [publicPage, status, router]);

  // Les onglets s'ouvrent sans attente : leurs données arrivent pendant que la page est calme.
  useEffect(() => {
    if (publicPage || status !== "authenticated") return;
    const t = window.setTimeout(() => ["/api/v2/events", "/api/v2/wishlist", "/api/v2/me", "/api/v2/anniversaires"].forEach(prefetchApi), 600);
    return () => window.clearTimeout(t);
  }, [publicPage, status]);

  const ready = publicPage || status === "authenticated";
  const tabs = !hideTabs && !publicPage;
  const width = narrow ? "max-w-2xl" : "max-w-6xl";

  return (
    <div className="flex min-h-[100dvh] flex-col bg-santa-blush text-santa-ink">
      {title && <Head><title>{`${title} · Secret Santa`}</title></Head>}
      {tabs && (
        <nav aria-label="Navigation principale" style={{ viewTransitionName: "onglets" }} className="fixed inset-x-0 bottom-0 z-40 bg-santa-ink pb-[env(safe-area-inset-bottom)] text-santa-cream md:sticky md:inset-auto md:top-0 md:w-full md:pb-0">
          <div className="mx-auto flex max-w-6xl items-center md:h-[68px] md:gap-2 md:px-8">
            <Link href="/accueil" className="mr-auto hidden font-display text-[24px] md:block">Secret Santa</Link>
            {TABS.map(({ href, label, icon: Icon }) => {
              const active = router.pathname.startsWith(href);
              return (
                <Link key={href} href={href} aria-current={active ? "page" : undefined}
                  className={cn("group flex min-h-[64px] flex-1 flex-col items-center justify-center gap-1 text-[12px] font-bold outline-none md:min-h-11 md:flex-none md:flex-row md:gap-2 md:rounded-full md:px-5 md:text-[15px] md:focus-visible:ring-2 md:focus-visible:ring-santa-gold", active ? "text-white md:bg-santa-red" : "text-santa-pink/80 hover:text-white")}>
                  <span className={cn("flex h-8 w-14 items-center justify-center rounded-full transition group-focus-visible:ring-2 group-focus-visible:ring-santa-gold md:h-auto md:w-auto", active && "bg-santa-red md:bg-transparent")}><Icon className="h-5 w-5" strokeWidth={2.2} /></span>
                  {label}
                </Link>
              );
            })}
          </div>
        </nav>
      )}
      {ready && top}
      <main className={cn("mx-auto w-full flex-1 px-4 sm:px-6 md:px-8", width, tabs ? "pb-[calc(6.5rem+env(safe-area-inset-bottom))] md:pb-20" : "pb-12", !top && "pt-[calc(1.25rem+env(safe-area-inset-top))] md:pt-10")}>
        {(title || back) && !top && (
          <header className="mb-6 flex items-center gap-3">
            {back && <BackLink href={back} />}
            {title && <h1 className="min-w-0 flex-1 font-display text-[clamp(2rem,6vw,3.25rem)] leading-[1.02]">{title}</h1>}
            {action}
          </header>
        )}
        {ready ? children : <Spinner />}
        {/* Pas dans la création de groupe : sa barre de boutons fixe la recouvrirait. */}
        {ready && !hideTabs && <AmazonNote className="mx-auto mt-14 max-w-[56ch] text-center text-santa-ink/80" />}
      </main>
    </div>
  );
}

export function BackLink({ href, className }: { href: string; className?: string }) {
  return (
    <Link href={href} aria-label="Retour" className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-santa-ink transition hover:bg-santa-cream focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-santa-gold", className)}>
      <ChevronLeft className="h-6 w-6" />
    </Link>
  );
}

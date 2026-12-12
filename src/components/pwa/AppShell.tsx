import React, { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { useSession } from "next-auth/react";
import { Home, Gift, User, ChevronLeft } from "lucide-react";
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
  action?: React.ReactNode;
  children: React.ReactNode;
}

export default function AppShell({ title, back, publicPage, hideTabs, action, children }: Props) {
  const router = useRouter();
  const { status } = useSession();

  useEffect(() => {
    if (!publicPage && status === "unauthenticated") {
      router.replace(`/bienvenue?callbackUrl=${encodeURIComponent(router.asPath)}`);
    }
  }, [publicPage, status, router]);

  const ready = publicPage || status === "authenticated";

  return (
    <div className="min-h-[100dvh] bg-santa-cream text-santa-ink">
      {title !== undefined && (
        <header className="sticky top-0 z-20 border-b border-rose-100/70 bg-santa-cream/90 backdrop-blur pt-[env(safe-area-inset-top)]">
          <div className="mx-auto flex h-14 max-w-lg items-center gap-2 px-4">
            {back ? (
              <button
                aria-label="Retour"
                onClick={() => (typeof back === "string" ? router.push(back) : router.back())}
                className="-ml-2 rounded-full p-2 hover:bg-rose-50"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
            ) : null}
            <h1 className="flex-1 truncate text-lg font-bold">{title}</h1>
            {action}
          </div>
        </header>
      )}
      <main className={cn("mx-auto max-w-lg px-4 pt-4", hideTabs ? "pb-10" : "pb-28")}>{ready ? children : <Spinner />}</main>
      {!hideTabs && !publicPage && (
        <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-rose-100 bg-white/95 backdrop-blur pb-[env(safe-area-inset-bottom)]">
          <div className="mx-auto grid max-w-lg grid-cols-3">
            {TABS.map((t) => {
              const active = t.match.some((m) => router.pathname.startsWith(m));
              const Icon = t.icon;
              return (
                <Link
                  key={t.href}
                  href={t.href}
                  className={cn("flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold", active ? "text-santa-red" : "text-stone-400")}
                >
                  <Icon className="h-6 w-6" strokeWidth={active ? 2.4 : 1.8} />
                  {t.label}
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}

import Head from "next/head";
import Link from "next/link";
import { Velvet, type VelvetName } from "./Velvet";
import { btnClass } from "./ui";

/** Page d'erreur ou d'impasse, avec une seule sortie. */
export function Dead({ art, title, text, href, label }: { art: VelvetName; title: string; text: string; href: string; label: string }) {
  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center bg-santa-pink px-6 py-12 text-center text-santa-ink">
      <Head><title>{`${title} · Secret Santa`}</title></Head>
      <Velvet name={art} width={160} priority />
      <h1 className="mt-8 font-display text-[clamp(2.6rem,9vw,5rem)] leading-[0.95]">{title}</h1>
      <p className="mt-4 max-w-[38ch] text-[18px]">{text}</p>
      <Link href={href} className={btnClass({}, "mt-8")}>{label}</Link>
    </main>
  );
}

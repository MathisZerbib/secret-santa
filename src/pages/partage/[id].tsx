import Head from "next/head";
import type { GetServerSideProps } from "next";
import { Seo } from "@/components/pwa/Seo";
import { previewFacts, previewSelect } from "@/lib/secret-santa/preview";
import prisma from "../../../prisma/prisma";
import EventPage from "../evenements/[id]";

interface PageProps {
  meta: { title: string; description: string; path: string; image: string; imageAlt: string } | null;
}

/** Version de /evenements/[id] servie aux robots d'aperçu (voir next.config.mjs). Ne donne jamais le code d'invitation. */
export const getServerSideProps: GetServerSideProps<PageProps> = async ({ params }) => {
  const id = String(params?.id ?? "");
  const event = await prisma.event.findUnique({ where: { id }, select: previewSelect });
  if (!event) return { props: { meta: null } };
  const { host, exchange, version } = previewFacts(event);
  return {
    props: {
      meta: {
        title: event.name,
        description: `Organisé par ${host}. ${exchange} Ouvre le groupe pour suivre la suite.`,
        path: `/evenements/${encodeURIComponent(id)}`,
        image: `/api/og/${encodeURIComponent(id)}?groupe=1&v=${version}`,
        imageAlt: `Un paquet cadeau et le nom du groupe : ${event.name}`,
      },
    },
  };
};

export default function Partage({ meta }: PageProps) {
  return (
    <>
      <Head>
        <title>{meta ? `${meta.title} · Secret Santa` : "Secret Santa"}</title>
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      {meta && <Seo {...meta} />}
      <EventPage />
    </>
  );
}

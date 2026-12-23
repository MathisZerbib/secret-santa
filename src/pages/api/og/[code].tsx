import { readFile } from "fs/promises";
import { join } from "path";
import type { NextApiRequest, NextApiResponse } from "next";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { formatDate } from "@/lib/secret-santa/format";
import { listTitle } from "@/lib/secret-santa/listTitle";
import { CREAM, isLight, NIGHT, paperById, paperFor } from "@/lib/secret-santa/papers";
import { displayName, prisma } from "@/lib/secret-santa/server";
import { loadSharedList } from "@/lib/secret-santa/sharedList";

const font = (name: string) => readFile(join(process.cwd(), "src/assets/fonts", name));
const plate = (paper: string) => readFile(join(process.cwd(), "public/og", `${paper}.jpg`));

// Les polices n'ont pas d'emoji ; il reste dans le titre du message. Évite aussi un appel à un service externe.
const plain = (s: string) => s.replace(/\p{Extended_Pictographic}|\p{Emoji_Modifier}|[\u{1F1E6}-\u{1F1FF}\uFE0F\u200D]/gu, "").replace(/\s+/g, " ").trim();

/** Corps du nom : le plus grand qui tienne sur trois lignes, mot le plus long compris. */
function nameSize(name: string) {
  const longest = Math.max(...name.split(/\s+/).map((w) => w.length));
  return Math.max(24, Math.min(112, Math.floor(920 / longest), Math.max(46, Math.floor(1000 / Math.sqrt(name.length * 6)))));
}

/** Image d'aperçu d'une invitation, ou d'un groupe avec `?groupe=1` (le code est alors son identifiant), ou d'une liste d'envies avec `?liste=1`. Rien de plus que la page partagée. */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    const code = String(req.query.code);
    const invite = !req.query.groupe;
    const list = req.query.liste ? await loadSharedList(code) : null;
    const e = req.query.liste ? null : await prisma.event.findUnique({
      where: invite ? { inviteCode: code } : { id: code },
      select: { id: true, name: true, imageUrl: true, occasion: true, exchangeDate: true, organizer: { select: { name: true, nickname: true } } },
    });
    if (!e && !list) return res.redirect(302, "/og/site.jpg");
    const paper = e ? paperFor(e) : paperById(list!.paper)!;
    const [display, bold, bg] = await Promise.all([font("Caprasimo.ttf"), font("Figtree-Bold.ttf"), plate(paper.id)]);
    const host = (e && plain(displayName(e.organizer))) || "Un proche";
    const who = host.length > 22 ? `${host.slice(0, 21)}…` : host;
    const full = plain(e ? e.name : listTitle(plain(list!.name ?? "") || null)) || "un Secret Santa";
    const name = full.length > 60 ? `${full.slice(0, 59).trimEnd()}…` : full;
    const count = list?.items.length ?? 0;
    const above = list ? "De quoi faire plaisir" : invite ? `${who} t'invite à` : `Organisé par ${who}`;
    const pill = e ? `Échange le ${formatDate(e.exchangeDate, { day: "numeric", month: "long" })}` : count ? `${count} idée${count > 1 ? "s" : ""} cadeau${count > 1 ? "x" : ""}` : "Bientôt remplie";
    const light = !isLight(paper);
    const image = new ImageResponse(
      (
        <div style={{ display: "flex", width: 1200, height: 630, color: paper.ink, fontFamily: "Figtree" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt="" width={1200} height={630} style={{ position: "absolute", left: 0, top: 0 }} src={`data:image/jpeg;base64,${bg.toString("base64")}`} />
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 580, height: 630, padding: "52px 0 56px 64px" }}>
            <div style={{ display: "flex", fontFamily: "Caprasimo", fontSize: 34 }}>Secret Santa</div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", fontSize: 34, marginBottom: 14 }}>{above}</div>
              <div style={{ display: "flex", fontFamily: "Caprasimo", fontSize: nameSize(name), lineHeight: 0.95, letterSpacing: "-0.02em" }}>{name}</div>
            </div>
            <div style={{ display: "flex", alignSelf: "flex-start", borderRadius: 40, padding: "14px 28px", fontSize: 28, background: light ? CREAM : paper.ink, color: light ? paper.mood === "fete" ? NIGHT : "#3d0511" : CREAM }}>
              {pill}
            </div>
          </div>
        </div>
      ),
      { width: 1200, height: 630, fonts: [{ name: "Caprasimo", data: display, weight: 400 }, { name: "Figtree", data: bold, weight: 700 }] },
    );
    // En JPEG : WhatsApp ignore les images trop lourdes.
    const jpeg = await sharp(Buffer.from(await image.arrayBuffer())).jpeg({ quality: 86, mozjpeg: true }).toBuffer();
    res.setHeader("Content-Type", "image/jpeg");
    res.setHeader("Cache-Control", "public, max-age=3600, s-maxage=86400");
    res.send(jpeg);
  } catch (err) {
    console.error("Aperçu d'invitation", err);
    res.redirect(302, "/og/site.jpg");
  }
}

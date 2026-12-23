import { createHash } from "crypto";
import { parseDay } from "./birthdays";
import { listName } from "./listTitle";
import { isOwnPhoto } from "./photo";
import { seasonMood } from "./occasions";
import { paperFor } from "./papers";
import { HttpError, prisma } from "./server";

/** Ce qu'un lien partagé montre d'une liste d'envies, sans connexion : rien d'autre ne doit sortir d'ici, surtout pas les réservations. */
export async function loadSharedList(code: string) {
  const owner = await prisma.user.findUnique({
    where: { listCode: code },
    select: {
      id: true, name: true, nickname: true, listBirthday: true,
      wishlistItems: {
        orderBy: { createdAt: "desc" },
        select: { id: true, title: true, description: true, url: true, imageUrl: true, category: true, priceMin: true, priceMax: true, offers: true },
      },
    },
  });
  if (!owner) return null;
  const name = listName(owner);
  const paper = paperFor({ id: owner.id, occasion: seasonMood() === "noel" ? "NOEL" : "FETE" }).id;
  const items = owner.wishlistItems.map((i) => ({ ...i, imageUrl: isOwnPhoto(i.imageUrl) ? `/api/v2/liste/${code}/photo/${i.id}?${i.imageUrl!.split("?")[1]}` : i.imageUrl }));
  return { ownerId: owner.id, name, paper, items, birthday: parseDay(owner.listBirthday) };
}

/** L'adresse de l'image d'aperçu change avec ce qu'elle montre : les messageries la gardent en mémoire. */
export const listVersion = (name: string | null, count: number, paper: string) => createHash("sha1").update([name, count, paper].join("|")).digest("hex").slice(0, 8);

/** Empreinte du code gardé par l'appareil d'un proche : la base ne contient jamais le code lui-même. */
export function deviceKey(v: unknown): string {
  if (typeof v !== "string" || !/^[a-f0-9]{32}$/.test(v)) throw new HttpError(400, "Recharge la page et réessaie.");
  return createHash("sha256").update(v).digest("hex");
}

import { prisma } from "./server";
import { addressCutoff, isAddressNews } from "./address";
import { escapeHtml } from "./mail";
import { contactUser, notify } from "./notify";
import type { Occasion } from "./occasions";
import { memberPath } from "./service";

interface Me { id: string; postalAddress: string | null; postalAddressAt: Date | null }
interface Group { id: string; name: string; occasion: Occasion; status: string; inviteCode: string }

/** Enregistre ou retire mon adresse dans ce groupe, et prévient la personne qui m'a tiré si le tirage est fait. */
export async function saveAddress(event: Group, me: Me, address: string | null) {
  const now = new Date();
  if (address === me.postalAddress) return;
  await prisma.participant.update({ where: { id: me.id }, data: { postalAddress: address, postalAddressAt: address ? now : null } });
  if (event.status === "DRAWN" && isAddressNews(me, address, now)) await tellSanta(event, me.id, !!me.postalAddress);
}

/** Le message ne contient ni l'adresse ni le prénom tiré : quelqu'un pourrait lire par-dessus l'épaule. */
async function tellSanta(event: Group, receiverId: string, changed: boolean) {
  const mine = await prisma.assignment.findUnique({ where: { receiverId }, select: { giver: { include: { user: contactUser } } } });
  if (!mine) return;
  const title = changed ? "L'adresse d'envoi a changé" : "Tu sais où envoyer ton cadeau";
  const text = changed ? `Dans « ${event.name} », la personne à qui tu offres a corrigé son adresse. Vérifie-la avant de poster.` : `Dans « ${event.name} », la personne à qui tu offres a donné son adresse.`;
  await notify(mine.giver, {
    path: memberPath(event.id, event.inviteCode, mine.giver.claimToken, "/tirage"),
    push: { title, body: text },
    mail: { occasion: event.occasion, subject: `📮 ${title} · « ${event.name} »`, title, body: escapeHtml(text), cta: "Voir l'adresse" },
  });
}

/** Efface les adresses des échanges terminés depuis longtemps. */
export async function forgetAddresses(now = new Date()) {
  const { count } = await prisma.participant.updateMany({
    where: { postalAddress: { not: null }, event: { exchangeDate: { lt: addressCutoff(now) } } },
    data: { postalAddress: null, postalAddressAt: null },
  });
  return count;
}

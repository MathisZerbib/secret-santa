import { euros } from "./products";

/** Cadeau à plusieurs sur une liste partagée. L'app note les parts, elle ne touche jamais à l'argent. */
export interface GiftGroup {
  goal: number;
  members: { name: string; amount: number; me: boolean; buyer: boolean }[];
}

/** Ce qu'un proche sait d'une envie : prise par lui, par quelqu'un d'autre, ou offerte à plusieurs. */
export type TakenState = "me" | "other" | GiftGroup;

export const MAX_MEMBERS = 30;
export const MAX_AMOUNT = 100_000;
/** En dessous, se grouper n'a pas d'intérêt. Sans prix connu, on laisse le choix. */
const WORTH_SHARING = 30;

export const isGroup = (t: TakenState | undefined): t is GiftGroup => typeof t === "object";
export const myShare = (g: GiftGroup) => g.members.find((m) => m.me);

export function worthSharing(w: { priceMin: number | null; priceMax: number | null }) {
  const price = w.priceMax ?? w.priceMin;
  return price === null || price >= WORTH_SHARING;
}

/** Un montant en euros entiers, ou null s'il est absent ou absurde. */
export function readAmount(v: unknown): number | null {
  if (typeof v !== "string" && typeof v !== "number") return null;
  const text = String(v).replace(/[\s€]/g, "").replace(",", ".");
  const n = text ? Math.round(Number(text)) : NaN;
  return n >= 1 && n <= MAX_AMOUNT ? n : null;
}

/** Où en est le groupe : `left` est négatif si les parts dépassent le prix. */
export function progress(g: GiftGroup) {
  const total = g.members.reduce((sum, m) => sum + m.amount, 0);
  const left = g.goal - total;
  return { total, left, percent: Math.min(100, Math.floor((total / g.goal) * 100)) };
}

export function progressText(g: GiftGroup) {
  const { left } = progress(g);
  if (left > 0) return `Il manque ${euros(left)}`;
  return left < 0 ? `Le compte y est, avec ${euros(-left)} de trop` : "Le compte y est";
}

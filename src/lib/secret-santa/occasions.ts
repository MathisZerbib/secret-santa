/** Ce que fête un groupe, et l'ambiance qui va avec : couleurs, papiers, mots. */
export const OCCASIONS = ["NOEL", "ANNIVERSAIRE", "DEPART", "COLLEGUES", "FETE"] as const;
export type Occasion = (typeof OCCASIONS)[number];
export type Mood = "noel" | "fete";

interface Look {
  label: string;
  emoji: string;
  /** Exemple de nom de groupe. */
  example: string;
  /** Papier proposé d'abord. */
  paper: string;
}
export const OCCASION: Record<Occasion, Look> = {
  NOEL: { label: "Noël", emoji: "🎅", example: "Noël chez Mamie", paper: "berlingot" },
  ANNIVERSAIRE: { label: "Un anniversaire", emoji: "🎂", example: "Les 30 ans de Léa", paper: "ballons" },
  DEPART: { label: "Un départ", emoji: "🧳", example: "Le pot de Karim", paper: "vagues" },
  COLLEGUES: { label: "Entre collègues", emoji: "☕", example: "L'équipe du troisième", paper: "damier" },
  FETE: { label: "Une autre fête", emoji: "🎉", example: "La crémaillère d'Inès", paper: "confettis" },
};

export const isOccasion = (v: unknown): v is Occasion => OCCASIONS.includes(v as Occasion);
export const moodOf = (o: Occasion): Mood => (o === "NOEL" ? "noel" : "fete");

/** « Secret Santa » reste le nom de l'app ; hors Noël, la personne qui offre s'appelle autrement. */
export const WORDS: Record<Mood, { santa: string; game: string; inGame: string }> = {
  noel: { santa: "Secret Santa", game: "Secret Santa", inGame: "au Secret Santa" },
  fete: { santa: "ami secret", game: "échange de cadeaux", inGame: "à l'échange de cadeaux" },
};

const md = (d: Date) => (d.getMonth() + 1) * 100 + d.getDate();

/** L'ambiance des pages sans groupe. Mêmes dates que le script de _document. */
export const SEASON = { from: 1115, to: 1225 };
export const seasonMood = (now = new Date()): Mood => (md(now) >= SEASON.from && md(now) <= SEASON.to ? "noel" : "fete");

/** Ce qu'on fête sans doute à cette date : les Noëls en retard vont jusqu'à l'Épiphanie. */
export const occasionOn = (d: Date): Occasion => (md(d) >= SEASON.from || md(d) <= 106 ? "NOEL" : "FETE");

/** Date proposée : le 24 décembre pour Noël, sinon un samedi dans trois semaines environ. */
export function defaultDate(o: Occasion, now = new Date()) {
  if (o === "NOEL") return new Date(now.getFullYear() + (md(now) > 1224 ? 1 : 0), 11, 24);
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 21);
  d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7));
  return d;
}

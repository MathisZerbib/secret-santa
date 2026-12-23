/**
 * Affinage optionnel des envies avec un petit modèle open-source exécuté sur l'appareil (WebLLM + WebGPU).
 * Rien n'est envoyé à un serveur. Chargé à la demande uniquement (import dynamique).
 */
import type { ParsedWish } from "./wishes";

const MODEL = "Qwen2.5-0.5B-Instruct-q4f16_1-MLC";
const CATEGORIES = ["FASHION", "BEAUTY", "HOME", "CULTURE", "FOOD", "TECH", "EXPERIENCE", "OTHER"];

export function canUseOnDeviceAI(): boolean {
  return typeof navigator !== "undefined" && "gpu" in navigator;
}

type Engine = Awaited<ReturnType<typeof import("@mlc-ai/web-llm")["CreateMLCEngine"]>>;
let enginePromise: Promise<Engine> | null = null;

export function loadEngine(onProgress: (ratio: number, text: string) => void): Promise<Engine> {
  if (!enginePromise) {
    enginePromise = import("@mlc-ai/web-llm")
      .then(({ CreateMLCEngine }) =>
        CreateMLCEngine(MODEL, { initProgressCallback: (p) => onProgress(p.progress, p.text) })
      )
      .catch((e) => {
        enginePromise = null;
        throw e;
      });
  }
  return enginePromise;
}

const SCHEMA = JSON.stringify({
  type: "object",
  properties: {
    items: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: { type: "string" },
          description: { type: "string" },
          category: { type: "string", enum: CATEGORIES },
          priceMax: { type: ["integer", "null"] },
        },
        required: ["title", "description", "category", "priceMax"],
      },
    },
  },
  required: ["items"],
});

export async function refineWithAI(text: string, onProgress: (ratio: number, label: string) => void): Promise<ParsedWish[]> {
  const engine = await loadEngine(onProgress);
  const reply = await engine.chat.completions.create({
    temperature: 0,
    max_tokens: 900,
    response_format: { type: "json_object", schema: SCHEMA },
    messages: [
      {
        role: "system",
        content:
          "Tu transformes une liste d'envies de cadeaux écrite en français en objets JSON. Une entrée par cadeau. " +
          "title : le cadeau en quelques mots, sans article, avec une majuscule. description : marque, taille, couleur ou précision, sinon chaîne vide. " +
          `category : une valeur parmi ${CATEGORIES.join(", ")}. priceMax : le prix en euros s'il est donné, sinon null. N'invente rien.`,
      },
      { role: "user", content: text.slice(0, 1500) },
    ],
  });
  const raw = reply.choices[0]?.message?.content ?? "{}";
  const parsed = JSON.parse(raw) as { items?: Array<{ title?: string; description?: string; category?: string; priceMax?: number | null }> };
  return (parsed.items ?? [])
    .filter((x) => x.title && x.title.trim().length > 1)
    .slice(0, 30)
    .map((x) => ({
      title: [x.title!.trim(), (x.description ?? "").trim()].filter(Boolean).join(", ").slice(0, 150),
      category: CATEGORIES.includes(x.category ?? "") ? x.category! : "OTHER",
      priceMin: null,
      priceMax: typeof x.priceMax === "number" && x.priceMax > 0 ? Math.round(x.priceMax) : null,
      url: null,
    }));
}

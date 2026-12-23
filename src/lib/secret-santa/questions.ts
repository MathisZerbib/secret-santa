export const QUESTION_MAX = 300;
export const ANSWER_MAX = 600;
/** Questions sans réponse en même temps, et en tout dans un groupe : on demande, on n'inonde pas. */
export const MAX_WAITING = 3;
export const MAX_TOTAL = 20;

const words = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** Vrai si la question contient le prénom de la personne qui la pose. */
export function namesAsker(text: string, askerName: string) {
  const first = words(askerName)[0];
  return !!first && first.length > 1 && words(text).includes(first);
}

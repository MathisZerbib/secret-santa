import { Dead } from "@/components/pwa/Doc";
import { useMood } from "@/components/pwa/mood";

export default function ServerError() {
  return <Dead art="moufle" title={useMood() === "noel" ? "Le traîneau a calé" : "Le ruban s'est coincé"} text="Un problème de notre côté. Tes groupes ne sont pas perdus, réessaie dans quelques minutes." href="/" label="Réessayer" />;
}

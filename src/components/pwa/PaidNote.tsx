import type { ShopLink } from "@/lib/secret-santa/shops";
import { cn } from "@/lib/utils";

/** Mention obligatoire à côté des liens qui rapportent une commission. Rien si aucun ne le fait. */
export function PaidNote({ shops, className }: { shops: ShopLink[]; className?: string }) {
  const paid = [...new Set(shops.filter((s) => s.paid).map((s) => s.shop))];
  if (!paid.length) return null;
  return (
    <p className={cn("mt-3 text-[14px] leading-snug text-santa-ink/75", className)}>
      Liens rémunérés ({paid.join(", ")}) : si tu achètes, l&apos;app touche une commission et le prix ne change pas.
      {paid.includes("Amazon") && " En tant que Partenaire Amazon, je réalise un bénéfice sur les achats remplissant les conditions requises."}
    </p>
  );
}

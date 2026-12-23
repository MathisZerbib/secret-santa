import { amazonNotice, type ShopLink } from "@/lib/secret-santa/shops";
import { cn } from "@/lib/utils";

/** Mention obligatoire à côté des liens qui rapportent une commission. Rien si aucun ne le fait. */
export function PaidNote({ shops, className }: { shops: ShopLink[]; className?: string }) {
  const paid = [...new Set(shops.filter((s) => s.paid).map((s) => s.shop))];
  if (!paid.length) return null;
  return (
    <p className={cn("mt-3 text-[14px] leading-snug text-santa-ink/75", className)}>
      Liens rémunérés ({paid.join(", ")}) : si tu achètes, l&apos;app touche une commission et le prix ne change pas.
      {paid.includes("Amazon") && ` ${amazonNotice()}`}
    </p>
  );
}

/** La phrase d'Amazon seule, en bas des pages : elle doit être visible sur tout le site, même sans lien rémunéré à l'écran. */
export function AmazonNote({ className }: { className?: string }) {
  const text = amazonNotice();
  return text ? <p className={cn("text-[15px] leading-snug [text-wrap:balance]", className)}>{text}</p> : null;
}

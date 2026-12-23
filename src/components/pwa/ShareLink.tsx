import QRCode from "react-qr-code";
import { Copy, MessageCircle, QrCode, Share2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { Btn, btnClass } from "./ui";

/** Envoyer un lien : WhatsApp, copie, partage du téléphone ou QR code. */
export function ShareLink({ url, title, text }: { url: string; title: string; text: string }) {
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); toast({ title: "Lien copié" }); }
    catch { toast({ title: "Copie impossible", description: url, variant: "destructive" }); }
  };
  const share = async () => {
    if (navigator.share) await navigator.share({ title, text, url }).catch(() => {});
    else await copy();
  };
  return (
    <>
      <div className="grid gap-3">
        <a href={`https://wa.me/?text=${encodeURIComponent(`${text} : ${url}`)}`} target="_blank" rel="noopener noreferrer" className={btnClass({ variant: "green", block: true })}><MessageCircle className="h-5 w-5" />Envoyer sur WhatsApp</a>
        <div className="grid grid-cols-2 gap-3">
          <Btn variant="secondary" className="px-3" onClick={copy}><Copy className="h-5 w-5" />Copier</Btn>
          <Btn variant="secondary" className="px-3" onClick={share}><Share2 className="h-5 w-5" />Partager</Btn>
        </div>
      </div>
      <details className="mt-5">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-bold"><QrCode className="h-5 w-5" />Afficher le QR code</summary>
        <div className="mt-3 flex justify-center rounded-[24px] bg-white p-6"><QRCode value={url} size={200} fgColor="#3d0511" /></div>
      </details>
    </>
  );
}

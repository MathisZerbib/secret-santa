import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { cn } from "@/lib/utils";

/** Vrai dès que l'élément est entré à l'écran, et le reste. */
export function useSeen<T extends Element>(threshold = 0.3): [RefObject<T>, boolean] {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { threshold });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [threshold]);
  return [ref, seen];
}

/** Titre dont les mots sortent un par un de derrière la ligne, comme tirés d'un paquet. */
export function Rising({ lines, className, as: Tag = "h2" }: { lines: string[]; className?: string; as?: "h1" | "h2" }) {
  const [ref, seen] = useSeen<HTMLHeadingElement>(0.4);
  const words = lines.map((l) => l.split(" "));
  return (
    <Tag ref={ref} className={cn("rising", className)} data-seen={seen || undefined}>
      {words.map((line, i) => {
        const before = words.slice(0, i).reduce((n, l) => n + l.length, 0);
        return (
          <span key={i} className={lines.length > 1 ? "block whitespace-nowrap" : undefined}>
            {line.map((w, j) => <span key={j}><span className="rising__clip"><span className="rising__word" style={{ "--i": before + j } as CSSProperties}>{w}</span></span>{" "}</span>)}
          </span>
        );
      })}
    </Tag>
  );
}

/** Enfants directs qui montent l'un après l'autre quand le bloc arrive à l'écran. */
export function Stagger({ children, className }: { children: ReactNode; className?: string }) {
  const [ref, seen] = useSeen<HTMLDivElement>(0.2);
  return <div ref={ref} className={cn("stagger", className)} data-seen={seen || undefined}>{children}</div>;
}

import { useCallback, useEffect, useState } from "react";
import { toast } from "@/hooks/use-toast";
import { apiCall } from "./ui";

/** `install` : iPhone ou iPad, où seule l'app ajoutée à l'écran d'accueil peut notifier. `null` : pas encore su. */
export type PushState = "unsupported" | "install" | "denied" | "off" | "on" | null;

export const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

function quickState(): PushState {
  if (typeof window === "undefined") return null;
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return isIOS() ? "install" : "unsupported";
  if (Notification.permission === "denied") return "denied";
  return Notification.permission === "default" ? "off" : null;
}

async function currentSubscription() {
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) ?? null;
}

const sameKey = (a: ArrayBuffer | null, b: string) =>
  !!a && btoa(String.fromCharCode(...new Uint8Array(a))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") === b;

/** Abonne cet appareil et l'enregistre. Sans effet visible s'il l'est déjà. */
async function subscribe(quiet: boolean): Promise<boolean> {
  const server = await apiCall<{ key: string }>("/api/v2/push", { quiet });
  if (!server) return false;
  await navigator.serviceWorker.register("/sw.js");
  const { pushManager } = await navigator.serviceWorker.ready;
  let sub = await pushManager.getSubscription();
  if (sub && !sameKey(sub.options.applicationServerKey, server.key)) { await sub.unsubscribe(); sub = null; }
  sub ??= await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: server.key });
  return !!(await apiCall("/api/v2/push", { method: "POST", body: sub.toJSON(), quiet }));
}

/** Coupe les notifications sur cet appareil ; aussi appelé à la déconnexion. */
export async function disablePush() {
  try {
    const sub = "serviceWorker" in navigator ? await currentSubscription() : null;
    if (!sub) return;
    await apiCall("/api/v2/push", { method: "DELETE", body: { endpoint: sub.endpoint }, quiet: true });
    await sub.unsubscribe();
  } catch (e) {
    console.warn("Notifications", e);
  }
}

export function usePush() {
  const [state, setState] = useState<PushState>(quickState);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (quickState() !== null) return;
    let live = true;
    // Déjà autorisé : on réenregistre l'appareil au passage, au cas où le serveur l'aurait oublié.
    currentSubscription().then(async (sub) => (sub && (await subscribe(true)) ? "on" : "off")).catch(() => "off" as const)
      .then((s) => { if (live) setState(s as PushState); });
    return () => { live = false; };
  }, []);

  const enable = useCallback(async () => {
    setBusy(true);
    try {
      // Safari exige que la question suive directement le geste.
      const permission = await Notification.requestPermission();
      if (permission !== "granted") { setState(permission === "denied" ? "denied" : "off"); return; }
      const ok = await subscribe(false);
      setState(ok ? "on" : "off");
      if (ok) toast({ title: "Notifications activées sur cet appareil" });
    } catch (e) {
      console.warn("Notifications", e);
      setState("off");
      toast({ title: "Ça n'a pas marché", description: "Ce navigateur a refusé les notifications.", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  }, []);

  const disable = useCallback(async () => {
    setBusy(true);
    await disablePush();
    setState("off");
    setBusy(false);
  }, []);

  return { state, busy, enable, disable };
}

"use client";

import { useEffect, useState } from "react";
import { deletePushSubscription, savePushSubscription } from "@/app/[lang]/notifications/actions";
import type { Dictionary } from "@/i18n/dictionaries";
import { buttonClass, Notice, secondaryButtonClass } from "@/components/ui";

type State = "loading" | "unsupported" | "ios-install" | "denied" | "off" | "on" | "error";

const PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

function urlBase64ToUint8Array(base64: string) {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(padded);
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** iPhone and iPad allow web push only for sites added to the Home Screen. */
function needsHomeScreen() {
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent);
  return ios && !window.matchMedia("(display-mode: standalone)").matches;
}

async function currentState(): Promise<State> {
  if (!PUBLIC_KEY) return "unsupported";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    return needsHomeScreen() ? "ios-install" : "unsupported";
  }
  const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
  if (Notification.permission === "denied") return "denied";
  const subscription = await registration.pushManager.getSubscription();
  if (!subscription) return "off";
  // Keep the device attached to whoever is logged in now.
  await savePushSubscription(subscription.toJSON());
  return "on";
}

/** Turns push alerts on or off for this browser or phone. */
export function PushToggle({ texts }: { texts: Dictionary["notifications"]["push"] }) {
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    currentState().then(setState, () => setState("unsupported"));
  }, []);

  async function enable() {
    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "denied" : "off");
        return;
      }
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(PUBLIC_KEY),
      });
      const result = await savePushSubscription(subscription.toJSON());
      setState(result.ok ? "on" : "error");
    } catch (error) {
      console.error("push subscribe failed", error);
      setState("error");
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        await deletePushSubscription(subscription.endpoint);
        await subscription.unsubscribe();
      }
      setState("off");
    } finally {
      setBusy(false);
    }
  }

  if (state === "loading") return null;

  return (
    <section className="space-y-3 rounded-2xl border border-line p-5">
      <h2 className="font-semibold">{texts.title}</h2>
      <p className="text-sm text-muted">{texts.help}</p>
      {state === "unsupported" && <p className="text-sm text-muted">{texts.unsupported}</p>}
      {state === "ios-install" && <p className="text-sm">{texts.ios}</p>}
      {state === "denied" && <Notice tone="error">{texts.denied}</Notice>}
      {state === "error" && <Notice tone="error">{texts.error}</Notice>}
      {state === "on" && (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm">{texts.enabled}</p>
          <button type="button" onClick={disable} disabled={busy} className={`${secondaryButtonClass} text-sm`}>
            {texts.disable}
          </button>
        </div>
      )}
      {(state === "off" || state === "error") && (
        <button type="button" onClick={enable} disabled={busy} className={buttonClass}>
          {texts.enable}
        </button>
      )}
    </section>
  );
}

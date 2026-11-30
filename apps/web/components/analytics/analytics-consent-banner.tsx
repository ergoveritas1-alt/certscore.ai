"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ANALYTICS_CONSENT_CHANGE_EVENT, hasAnalyticsConsent } from "../../lib/analytics/consent";
import { isConsentSurfaceExcluded } from "../../lib/analytics/consent-shared";
import { mountKlaroConsent } from "../../lib/analytics/klaro-consent";
import { getPilotRedditChoice, pilotGlobalPrivacyControl, savePilotRedditChoice } from "../../lib/analytics/pilot-reddit";

const openPreferencesEvent = "certscore:open-cookie-preferences";
const campaignSlotId = "certscore-campaign-consent";

export function AnalyticsConsentBanner() {
  const pathname = usePathname();
  const rootSlot = useRef<HTMLDivElement>(null);
  const controller = useRef<ReturnType<typeof mountKlaroConsent> | null>(null);
  const host = useRef<HTMLDivElement | null>(null);
  const openWhenReady = useRef(false);
  const [scriptReady, setScriptReady] = useState(false);

  useEffect(() => {
    function open() {
      if (controller.current) controller.current.openPreferences();
      else openWhenReady.current = true;
    }

    window.addEventListener(openPreferencesEvent, open);
    return () => window.removeEventListener(openPreferencesEvent, open);
  }, []);

  useEffect(() => {
    if (!scriptReady || !window.klaro || !rootSlot.current) return;

    const element = document.createElement("div");
    element.id = "certscore-klaro";
    rootSlot.current.append(element);
    host.current = element;

    try {
      controller.current = mountKlaroConsent(window.klaro);
    } catch {
      element.remove();
      return;
    }

    if (openWhenReady.current) {
      openWhenReady.current = false;
      controller.current.openPreferences();
    }
    return () => {
      controller.current?.dispose();
      controller.current = null;
      host.current = null;
      element.remove();
    };
  }, [scriptReady]);

  useEffect(() => {
    const excluded = isConsentSurfaceExcluded(pathname);
    const slot = document.getElementById(campaignSlotId) ?? rootSlot.current;
    if (host.current) {
      host.current.hidden = excluded;
      if (host.current.parentElement !== slot) slot?.append(host.current);
    }
    controller.current?.sync();
  }, [pathname, scriptReady]);

  return (
    <>
      <div ref={rootSlot} hidden={isConsentSurfaceExcluded(pathname)} />
      <Script src="/vendor/klaro/0.7.22/klaro-no-css.js" strategy="afterInteractive" onReady={() => setScriptReady(true)} />
    </>
  );
}

export function CampaignConsentPlacement({ pilotReddit = false }: { pilotReddit?: boolean }) {
  const [allowsReddit, setAllowsReddit] = useState(false);
  const [canChooseReddit, setCanChooseReddit] = useState(false);
  const [gpc, setGpc] = useState(false);

  useEffect(() => {
    if (!pilotReddit) return;
    const refresh = () => {
      const blockedByGpc = pilotGlobalPrivacyControl();
      const available = !blockedByGpc && hasAnalyticsConsent();
      setGpc(blockedByGpc);
      setCanChooseReddit(available);
      setAllowsReddit(available && getPilotRedditChoice());
    };
    refresh();
    window.addEventListener(ANALYTICS_CONSENT_CHANGE_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(ANALYTICS_CONSENT_CHANGE_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [pilotReddit]);

  return (
    <>
      <div id={campaignSlotId} />
      {pilotReddit ? (
        <label className="mt-3 flex items-start gap-2 text-sm leading-5">
          <input
            type="checkbox"
            className="mt-1"
            checked={allowsReddit}
            disabled={!canChooseReddit}
            onChange={(event) => {
              const allowed = event.currentTarget.checked;
              savePilotRedditChoice(allowed);
              setAllowsReddit(allowed);
            }}
          />
          <span>Allow Reddit to measure whether its ads lead to pilot applications. {gpc ? "Global Privacy Control keeps Reddit measurement off." : "Available after you allow optional analytics."}</span>
        </label>
      ) : null}
    </>
  );
}

export function AnalyticsPreferencesButton() {
  const pathname = usePathname();
  if (isConsentSurfaceExcluded(pathname)) return null;

  return (
    <button type="button" className="hover:text-slate-900" onClick={() => window.dispatchEvent(new Event(openPreferencesEvent))}>
      Cookie preferences
    </button>
  );
}

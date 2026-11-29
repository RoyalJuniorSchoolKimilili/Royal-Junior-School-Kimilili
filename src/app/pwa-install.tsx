"use client";

import { useEffect, useState } from "react";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

export default function PwaInstall() {
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);
  const [installHelp, setInstallHelp] = useState("Open your browser menu and choose Install app or Add to Home screen.");

  useEffect(() => {
    const ua = navigator.userAgent;
    setIsAndroid(/Android/i.test(ua));
    const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const isBrave = /Brave/i.test(ua);
    const isFirefox = /Firefox\//i.test(ua);
    const isSamsung = /SamsungBrowser/i.test(ua);
    const isEdge = /Edg\//i.test(ua);
    const isChrome = /Chrome\//i.test(ua) && !isEdge;
    if (isIOS) {
      setInstallHelp("On iPhone or iPad: open this page in Safari, tap the Share button, scroll down, then tap Add to Home Screen and choose Add. Installation from other iPhone browsers may not be available.");
    } else if (isBrave) {
      setInstallHelp("In Brave on Android, tap the three-dot menu (⋮) and choose Add to Home screen. If Brave offers Install app, choose that. Brave may create a home-screen shortcut instead of a standalone app; websites cannot open Brave's install menu automatically.");
    } else if (isFirefox) {
      setInstallHelp("In Firefox, tap the three-dot menu and choose Install (or Add to Home screen), then confirm.");
    } else if (isSamsung) {
      setInstallHelp("In Samsung Internet, tap the menu (☰) and choose Add page to → Home screen, then confirm.");
    } else if (isChrome || isEdge) {
      setInstallHelp("Tap the browser menu (⋮) and choose Install app. If you see Add to Home screen instead, choose it and confirm.");
    } else {
      setInstallHelp("Open this page in your browser's full app (not an in-app preview), open its menu, and look for Install app or Add to Home screen. Some browsers do not support installing web apps.");
    }

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
      setHelpOpen(false);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    if (window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true) {
      setInstalled(true);
    }

    let registration: ServiceWorkerRegistration | undefined;
    if ("serviceWorker" in navigator && window.isSecureContext) {
      navigator.serviceWorker.register("/sw.js").then((value) => {
        registration = value;
      }).catch((error) => {
        console.error("PWA service worker registration failed:", error);
      });
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
      void registration;
    };
  }, []);

  async function installApp() {
    if (!installPrompt) {
      setHelpOpen((open) => !open);
      return;
    }
    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === "accepted") setInstalled(true);
    } finally {
      setInstallPrompt(null);
    }
  }

  return (
    <div className="pwa-install-wrap" style={{ display: "grid", justifyItems: "center", gap: 8, padding: "10px 16px", background: "#f7f5ef" }}>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 10 }}>
        <button type="button" className="pwa-install-button" onClick={installApp} aria-expanded={helpOpen} style={{ border: 0, borderRadius: 999, padding: "11px 22px", background: "#c9a34a", color: "#102b4e", fontWeight: 900, cursor: "pointer" }}>
          {installed ? "App installed ✓" : "Install App"}
        </button>
        {isAndroid && (
          <a href="https://github.com/RoyalJuniorSchoolKimilili/Royal-Junior-School-Kimilili/releases/download/royal-junior-android-1/app-debug.apk" download style={{ display: "inline-block", border: "1px solid #102b4e", borderRadius: 999, padding: "11px 22px", background: "#102b4e", color: "#ffffff", fontWeight: 900, textDecoration: "none" }}>
            Download Android App
          </a>
        )}
        <button type="button" onClick={() => window.location.reload()} aria-label="Refresh website" style={{ border: "1px solid #102b4e", borderRadius: 999, padding: "11px 22px", background: "#ffffff", color: "#102b4e", fontWeight: 800, cursor: "pointer" }}>
          ↻ Refresh
        </button>
      </div>
      {isAndroid && (
        <p style={{ maxWidth: 520, margin: 0, textAlign: "center", color: "#263b56", fontSize: 12, lineHeight: 1.45 }}>
          Download the Android APK, open the downloaded file, then confirm Install when Android asks.
        </p>
      )}
      {helpOpen && !installed && (
        <p className="pwa-install-help" style={{ maxWidth: 520, margin: 0, textAlign: "center", color: "#263b56", fontSize: 13, lineHeight: 1.5 }}>
          {installHelp}
        </p>
      )}
    </div>
  );
}

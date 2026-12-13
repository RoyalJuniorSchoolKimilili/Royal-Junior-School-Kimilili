"use client";

import { useEffect } from "react";

export default function LegacyWebsiteRedirect() {
  useEffect(() => {
    window.location.replace("/");
  }, []);

  return (
    <main style={{ minHeight: "60vh", display: "grid", placeItems: "center", padding: 24, textAlign: "center" }}>
      <div>
        <h1>Royal Junior School Kimilili</h1>
        <p>Taking you to the official school website…</p>
        <p><a href="https://royaljuniorschoolkimilili.co.ke/">Continue to the main website</a></p>
      </div>
    </main>
  );
}

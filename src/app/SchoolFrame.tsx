"use client";

import { useEffect, useRef } from "react";

export default function SchoolFrame({ src }: { src: string }) {
  const frameRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;

    let observer: ResizeObserver | null = null;

    const resizeFrame = () => {
      try {
        const doc = frame.contentDocument;
        if (!doc) return;
        const height = Math.max(
          doc.documentElement?.scrollHeight || 0,
          doc.body?.scrollHeight || 0
        );
        if (height > 0) frame.style.height = `${height}px`;
      } catch {
        // Keep the fallback iframe height if the embedded page is unavailable.
      }
    };

    const handleLoad = () => {
      observer?.disconnect();
      resizeFrame();
      const doc = frame.contentDocument;
      if (doc?.documentElement && typeof ResizeObserver !== "undefined") {
        observer = new ResizeObserver(resizeFrame);
        observer.observe(doc.documentElement);
        if (doc.body) observer.observe(doc.body);
      }
    };

    frame.addEventListener("load", handleLoad);
    if (frame.contentDocument?.readyState === "complete") handleLoad();

    return () => {
      frame.removeEventListener("load", handleLoad);
      observer?.disconnect();
    };
  }, [src]);

  return (
    <iframe
      ref={frameRef}
      title="The Royal Junior School Kimilili website"
      src={src}
      style={{ display: "block", width: "100%", height: 1200, minHeight: 1200, border: 0 }}
      allow="clipboard-read; clipboard-write"
    />
  );
}

"use client";

import { useEffect, useRef } from "react";
import type { LegacyPageData } from "@/lib/legacy-pages";

export function LegacyPage({ html, bodyClass, stylesheets, scripts }: LegacyPageData) {
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previousBodyClass = document.body.className;
    document.body.className = bodyClass;

    const styleLinks = stylesheets.map((href) => {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = href;
      document.head.appendChild(link);
      return link;
    });

    let active = true;
    const injectedScripts: HTMLScriptElement[] = [];

    async function loadScripts() {
      for (const scriptInfo of scripts) {
        if (!active) return;
        await new Promise<void>((resolve, reject) => {
          const script = document.createElement("script");
          script.src = scriptInfo.src;
          if (scriptInfo.type === "module") script.type = "module";
          script.onload = () => resolve();
          script.onerror = () => reject(new Error(`Unable to load page script: ${scriptInfo.src}`));
          injectedScripts.push(script);
          document.body.appendChild(script);
        });
      }
    }

    void loadScripts().catch((error: unknown) => {
      console.error("Next.js legacy page initialization failed", error);
    });

    return () => {
      active = false;
      document.body.className = previousBodyClass;
      for (const link of styleLinks) link.remove();
      for (const script of injectedScripts) script.remove();
      if (contentRef.current) contentRef.current.replaceChildren();
    };
  }, [bodyClass, scripts, stylesheets]);

  return <div ref={contentRef} dangerouslySetInnerHTML={{ __html: html }} />;
}

"use client";

import { useEffect } from "react";
import { css } from "styled-system/css";

// Shown instead of a blank "Application error" page when something on a page crashes.
// It keeps the visitor in the site (Try again / Reload) and prints the real error, so a
// screenshot of this screen is enough to find the cause.
const wrapCss = css({ minH: "60vh", bg: "canvas", display: "flex", alignItems: "center", justifyContent: "center", p: "24px", boxSizing: "border-box" });
const cardCss = css({ maxW: "460px", w: "100%", boxSizing: "border-box", textAlign: "center", display: "flex", flexDirection: "column", gap: "12px", alignItems: "center" });
const eyebrowCss = css({ textStyle: "eyebrow", color: "ink3" });
const titleCss = css({ textStyle: "heading", fontWeight: 600, color: "ink" });
const textCss = css({ textStyle: "body", color: "ink2" });
const rowCss = css({ mt: "8px", display: "flex", gap: "10px", flexWrap: "wrap", justifyContent: "center" });
const btnRaw = css.raw({ display: "inline-flex", alignItems: "center", justifyContent: "center", h: "42px", px: "22px", borderRadius: "pill", border: "none", cursor: "pointer", textStyle: "body", fontWeight: 600 });
const primaryCss = css(btnRaw, { bg: "ink", color: "white", _hover: { bg: "rgba(0, 0, 0, 0.8)" } });
const secondaryCss = css(btnRaw, { bg: "rgba(0, 0, 0, 0.05)", color: "ink", _hover: { bg: "rgba(0, 0, 0, 0.1)" } });
const detailsCss = css({ mt: "12px", w: "100%", textAlign: "left", textStyle: "meta", color: "ink3", "& summary": { cursor: "pointer" } });
const preCss = css({ mt: "6px", p: "10px 12px", bg: "rgba(0, 0, 0, 0.04)", borderRadius: "8px", whiteSpace: "pre-wrap", overflowWrap: "anywhere", textStyle: "meta" });

export default function ErrorScreen({ error, reset }: { error: Error & { digest?: string }; reset?: () => void }) {
  useEffect(() => {
    console.error("KickAir page error:", error);
  }, [error]);

  const details = [
    error.message && `Message: ${error.message}`,
    error.digest && `Reference: ${error.digest}`,
    typeof window !== "undefined" && `Page: ${window.location.pathname}`,
    typeof navigator !== "undefined" && `Browser: ${navigator.userAgent}`,
  ].filter(Boolean).join("\n");

  return (
    <main className={wrapCss}>
      <div className={cardCss}>
        <p className={eyebrowCss}>Something went wrong</p>
        <h1 className={titleCss}>This page didn&apos;t load properly</h1>
        <p className={textCss}>Nothing you did was lost. Try again, or reload the page. If it keeps happening, send us a screenshot of this screen with the details below.</p>
        <div className={rowCss}>
          {reset && <button type="button" onClick={() => reset()} className={primaryCss}>Try again</button>}
          <button type="button" onClick={() => window.location.reload()} className={reset ? secondaryCss : primaryCss}>Reload the page</button>
        </div>
        <details className={detailsCss}>
          <summary>Details for support</summary>
          <pre className={preCss}>{details}</pre>
        </details>
      </div>
    </main>
  );
}

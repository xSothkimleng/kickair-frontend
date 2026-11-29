"use client";

import "./globals.css";
import ErrorScreen from "@/components/layout/ErrorScreen";

// Last line of defence: a crash in the root layout itself. It replaces the whole document,
// so it brings its own <html> and <body>.
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  return (
    <html lang="en">
      <body>
        <ErrorScreen error={error} />
      </body>
    </html>
  );
}

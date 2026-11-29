"use client";

import ErrorScreen from "@/components/layout/ErrorScreen";

// A crash inside a page keeps the navbar and footer (the layout) and shows this instead of
// a blank screen.
export default function MainError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorScreen error={error} reset={reset} />;
}

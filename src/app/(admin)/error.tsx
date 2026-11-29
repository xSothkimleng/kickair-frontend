"use client";

import ErrorScreen from "@/components/layout/ErrorScreen";

// A crash inside an admin page shows this instead of
// a blank screen.
export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorScreen error={error} reset={reset} />;
}

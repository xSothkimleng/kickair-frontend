"use client";

import { usePathname } from "next/navigation";

// Pages that fill the screen like an app and scroll inside themselves get no footer
// (the Messages page: only the conversation list and the chat scroll).
const NO_FOOTER = [/^\/dashboard\/(client|freelancer)\/messages\/?$/];

export default function FooterGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "";
  if (NO_FOOTER.some(re => re.test(pathname))) return null;
  return <>{children}</>;
}

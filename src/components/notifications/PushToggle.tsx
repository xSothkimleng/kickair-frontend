"use client";

import { useEffect, useState } from "react";
import { BellOff, BellPlus, BellRing } from "lucide-react";
import { css } from "styled-system/css";
import { Button, Spinner, Tooltip, toast } from "@/components/ds";
import { isConfigured, isSupported, getPermission, isSubscribed, subscribe, unsubscribe } from "@/lib/webPush";

// Panda reads a tooltip's `content` prop as the CSS `content` property (it even follows
// these constants), and a straight apostrophe breaks its stylesheet step: use ’ in them.
const TIP_NOT_READY = "Browser notifications aren’t switched on for KickAir yet. You still get every notification here and in the bell.";
const TIP_BLOCKED = "Notifications are blocked for this site. Click the lock icon next to the address bar and allow Notifications, then reload.";
const TIP_ON = "You’ll get native browser notifications even when this tab is in the background. Click to turn off.";
const TIP_OFF = "Get native browser notifications from KickAir, even when this tab is in the background.";

// span so the tooltip works on a disabled button
const disabledWrapCss = css({ display: "inline-flex" });

/**
 * Self-contained enable/disable button for browser (Chrome) push notifications.
 * Drop it into any header/toolbar — it renders nothing when the browser
 * doesn't support web push.
 */
export default function PushToggle() {
  // null = still detecting (also covers SSR, where we render nothing)
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [denied, setDenied] = useState(false);
  const [supported, setSupported] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isSupported()) return;
    setSupported(true);
    setDenied(getPermission() === "denied");
    isSubscribed().then(setEnabled).catch(() => setEnabled(false));
  }, []);

  if (!supported || enabled === null) return null;

  // The site was built without its push key: say so instead of a button that does nothing.
  if (!isConfigured()) {
    return (
      <Tooltip content={TIP_NOT_READY}>
        <span className={disabledWrapCss}>
          <Button size='sm' variant='outline' disabled>
            <BellOff size={16} />
            Browser notifications not available yet
          </Button>
        </span>
      </Tooltip>
    );
  }

  if (denied) {
    return (
      <Tooltip content={TIP_BLOCKED}>
        <span className={disabledWrapCss}>
          <Button size='sm' variant='outline' disabled>
            <BellOff size={16} />
            Browser notifications blocked
          </Button>
        </span>
      </Tooltip>
    );
  }

  const handleClick = async () => {
    setBusy(true);
    try {
      if (enabled) {
        await unsubscribe();
        setEnabled(false);
      } else {
        const ok = await subscribe();
        setEnabled(ok);
        const permission = getPermission();
        setDenied(permission === "denied");
        // The browser's question was closed without an answer: tell them what to do.
        if (!ok && permission === "default") toast.error("Choose Allow when your browser asks, to turn on browser notifications.");
      }
    } catch {
      // Leave the current state; the user can retry.
      toast.error("Browser notifications couldn't be turned on. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Tooltip content={enabled ? TIP_ON : TIP_OFF}>
      <Button size='sm' variant={enabled ? "outline" : "solid"} onClick={handleClick} disabled={busy}>
        {busy ? <Spinner size={14} /> : enabled ? <BellRing size={16} /> : <BellPlus size={16} />}
        {enabled ? "Browser notifications on" : "Enable browser notifications"}
      </Button>
    </Tooltip>
  );
}

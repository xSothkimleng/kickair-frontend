import { Send } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { css, cx } from "styled-system/css";
import { button } from "@/components/ds";

/**
 * Shown when a phone code could not be delivered because the number is not
 * linked to the KickAir Telegram bot yet. The link opens the bot; once the user
 * shares their contact there, the code arrives in that chat by itself — the only
 * thing left to do on this screen is type it in.
 *
 * On a computer the same bot link is also shown as a QR code, so someone without
 * Telegram on that computer can scan it and get the code on their phone.
 */

const wrap = css({ display: "flex", flexDirection: "column", gap: "16px" });
const steps = css({
  display: "flex",
  flexDirection: "column",
  gap: "8px",
  m: 0,
  pl: "20px",
  textStyle: "body",
  color: "body",
  "& strong": { fontWeight: 600, color: "heading" },
});
const openButton = css(button.raw({ variant: "solid", size: "md", full: true }), {
  // Telegram's brand blue so the button reads as "this leaves for Telegram".
  bg: "#2AABEE",
  // globals.css `a { color: inherit }` beats the recipe's white on an anchor.
  color: "white !important",
  _hover: { bg: "#229ED9" },
});
// Phones open the link directly; the QR code and its wording are for computers only.
const onComputer = css({ display: { base: "none", md: "inline" } });
const onPhone = css({ display: { base: "inline", md: "none" } });
const qrCard = css({
  display: { base: "none", md: "flex" },
  alignItems: "center",
  gap: "16px",
  p: "14px",
  borderRadius: "12px",
  border: "1px solid",
  borderColor: "border",
  bg: "canvas",
});
const qrBox = css({ flexShrink: 0, display: "flex", p: "8px", borderRadius: "8px", bg: "white" });
const qrTitle = css({ textStyle: "ui", fontWeight: 600, color: "heading" });
const qrText = css({ mt: "4px", textStyle: "meta", color: "ink2" });

export function TelegramLinkSteps({ botUrl, className }: { botUrl: string; className?: string }) {
  return (
    <div className={cx(wrap, className)}>
      <ol className={steps}>
        <li>
          <span className={onPhone}>Tap <strong>Open Telegram</strong> below.</span>
          <span className={onComputer}>Click <strong>Open Telegram</strong>, or scan the QR code with your phone.</span>
        </li>
        <li>Press <strong>Start</strong>, then <strong>Share my phone number</strong>.</li>
        <li>Come back here and enter the 6-digit code from the chat.</li>
      </ol>
      <a href={botUrl} target="_blank" rel="noopener noreferrer" className={openButton}>
        <Send size={18} aria-hidden />
        Open Telegram
      </a>
      <div className={qrCard}>
        <div className={qrBox}>
          <QRCodeSVG value={botUrl} size={112} marginSize={0} title="QR code that opens the KickAir bot in Telegram" />
        </div>
        <div>
          <p className={qrTitle}>No Telegram on this computer?</p>
          <div className={qrText}>Scan this with your phone&apos;s camera. It opens the KickAir bot in Telegram on your phone, and the code arrives there.</div>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, Tag } from "lucide-react";
import { css, cva } from "styled-system/css";
import { Spinner, toast } from "@/components/ds";
import { api } from "@/lib/api";
import type { CustomOrder } from "@/types/customOrder";
import { useCoInvalidate } from "@/components/customOrders/hooks";
import { fmtUsdShort, isOfferExpired, roundTitle } from "@/components/customOrders/offerRounds";
import { clockTime, firstNameOf, toneChip } from "./chatKit";

/* ── layout ── */
const rowCss = cva({
  base: { display: "flex", mt: "14px" },
  variants: { mine: { true: { justifyContent: "flex-end" }, false: { justifyContent: "flex-start" } } },
});
const cardCss = cva({
  base: { w: "100%", maxW: "460px", bg: "surface", borderWidth: "1px", borderStyle: "solid", borderRadius: "card", overflow: "hidden", boxShadow: "0 1px 3px rgba(0, 0, 0, 0.05)" },
  variants: { yourTurn: { true: { borderColor: "rgba(0, 113, 227, 0.35)" }, false: { borderColor: "hairline" } } },
});
const headCss = css({ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", px: "16px", py: "10px", bg: "surface2", borderBottomWidth: "1px", borderBottomStyle: "solid", borderBottomColor: "hairline" });
const eyebrowCss = css({ display: "flex", alignItems: "center", gap: "8px", minW: 0, textStyle: "meta", fontWeight: 600, color: "ink2" });
const bodyCss = css({ px: "16px", py: "14px", display: "flex", flexDirection: "column", gap: "12px" });
const titleCss = css({ textStyle: "body", fontWeight: 600, color: "ink" });
const gridCss = css({ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "8px" });
const cellCss = css({ bg: "canvas", borderRadius: "tile", px: "10px", py: "8px", minW: 0 });
const cellKeyCss = css({ textStyle: "micro", color: "ink2" });
const cellValCss = css({ textStyle: "body", fontWeight: 600, color: "ink", fontVariantNumeric: "tabular-nums", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" });
const scopeCss = css({ textStyle: "ui", color: "ink2", whiteSpace: "pre-wrap", overflowWrap: "anywhere" });
const noteCss = css({ textStyle: "ui", color: "ink2", bg: "canvas", borderRadius: "tile", px: "12px", py: "8px", whiteSpace: "pre-wrap", overflowWrap: "anywhere" });
const moneyRowCss = css({ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "12px", borderTopWidth: "1px", borderTopStyle: "dashed", borderTopColor: "hairlineStrong", pt: "10px" });
const moneyKeyCss = css({ textStyle: "ui", color: "ink2" });
const moneyValCss = css({ textStyle: "lead", fontWeight: 700, color: "ink", fontVariantNumeric: "tabular-nums" });
const moneySubCss = css({ textStyle: "meta", color: "ink3", mt: "-6px" });
const actionsCss = css({ display: "flex", flexWrap: "wrap", gap: "8px", px: "16px", pb: "16px" });
const waitingCss = css({ display: "flex", alignItems: "flex-start", gap: "8px", px: "16px", pb: "14px", textStyle: "ui", color: "ink2" });
const waitingIconCss = css({ flexShrink: 0, mt: "3px" });
const btnCss = cva({
  base: {
    minH: "44px", px: "16px", borderRadius: "input", textStyle: "body", fontWeight: 600, cursor: "pointer",
    display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "6px",
    _disabled: { opacity: 0.55, cursor: "not-allowed" },
  },
  variants: {
    tone: {
      primary: { flex: "1 1 160px", bg: "accent", color: "white", border: "none", _hover: { bg: "accentHover" } },
      outline: { bg: "surface", color: "ink", borderWidth: "1px", borderStyle: "solid", borderColor: "borderStrong", _hover: { bg: "canvas" } },
      quiet: { bg: "transparent", color: "errorText", border: "none", px: "12px", _hover: { bg: "errorTint" } },
      plain: { bg: "transparent", color: "ink2", border: "none", px: "12px", _hover: { bg: "canvas" } },
    },
  },
});

/* ── compact line for rounds that are no longer live ── */
const compactCss = css({ display: "flex", alignItems: "center", gap: "8px", maxW: "460px", px: "12px", py: "7px", borderWidth: "1px", borderStyle: "dashed", borderColor: "hairlineStrong", borderRadius: "tile", textStyle: "ui", color: "ink2" });
const compactRowCss = cva({
  base: { display: "flex", mt: "10px" },
  variants: { mine: { true: { justifyContent: "flex-end" }, false: { justifyContent: "flex-start" } } },
});
const compactStrongCss = css({ fontWeight: 600, color: "ink" });
const strikeCss = css({ textDecoration: "line-through" });
const iconCss = css({ flexShrink: 0 });

const dayWord = (n: number | null | undefined) => (n == null ? "Flexible" : `${n} ${n === 1 ? "day" : "days"}`);

interface DealCardProps {
  deal: CustomOrder;
  /** Index into `deal.offers`, or -1 for the client's opening request. */
  index: number;
  live: boolean;
  commissionRate: number | null;
  /** Opens the counter / new-offer form under the chat. */
  onAnswer: (deal: CustomOrder) => void;
  onChanged: () => void;
}

/**
 * One step of a custom-order negotiation inside the chat. The live step (the
 * newest round of an open custom order) is a full card with the viewer's choices;
 * any earlier step is one compact line, crossed out when it was replaced.
 * The buttons call the same endpoints as the custom-order page, so the API's
 * rules (whose turn, expiry, agreed terms) stay the only rules.
 */
/** How the newest round of a closed negotiation ended. */
const LAST_ROUND_END: Record<string, string> = { accepted: "accepted", declined: "declined", withdrawn: "declined", expired: "expired", offered: "expired" };

export default function DealCard({ deal, index, live, commissionRate, onAnswer, onChanged }: DealCardProps) {
  const router = useRouter();
  const invalidate = useCoInvalidate();
  const [busy, setBusy] = useState<string | null>(null);

  const viewer = deal.viewer_role;
  const otherName = viewer === "freelancer" ? deal.client.name : deal.freelancer.name;
  const first = firstNameOf(otherName);
  const isRequest = index < 0;
  const round = isRequest ? null : deal.offers[index];
  const senderRole = isRequest ? "client" : round!.sender_role;
  const mine = senderRole === viewer;
  const who = mine ? "you" : first;
  const price = isRequest ? Number(deal.budget) : Number(round!.total);
  const days = isRequest ? deal.desired_timeline_days : round!.delivery_days;
  const revisions = isRequest ? null : round!.revisions;
  const rate = commissionRate ?? null;
  const pct = rate !== null ? Math.round(rate * 100) : null;

  const run = async (key: string, action: () => Promise<unknown>, confirmText?: string) => {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(key);
    try {
      await action();
      await invalidate();
      onChanged();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "That didn't work. Please try again.");
    } finally {
      setBusy(null);
    }
  };

  /* ── compact (not live) ── */
  if (!live) {
    const lastIndex = deal.offers.length - 1;
    let end = "replaced";
    let strike = true;
    if (isRequest) {
      end = deal.offers.length ? "answered" : deal.status === "withdrawn" ? "withdrawn" : deal.status === "declined" ? "declined" : deal.status;
      strike = !deal.offers.length;
    } else if (deal.offers[index + 1]?.accepts_previous) {
      // The next round agreed to these terms as they stood.
      end = "agreed";
      strike = false;
    } else if (index === lastIndex) {
      end = LAST_ROUND_END[deal.status] ?? deal.status;
      strike = deal.status !== "accepted";
    }
    const label = isRequest ? "Custom order request" : round!.accepts_previous ? "Agreement" : roundTitle(round!);
    const summary = isRequest
      ? `${fmtUsdShort(price)} budget · ${dayWord(days)}`
      : `${fmtUsdShort(price)} · ${dayWord(days)}${revisions != null ? ` · ${revisions} ${revisions === 1 ? "revision" : "revisions"}` : ""}`;
    return (
      <div className={compactRowCss({ mine })}>
        <div className={compactCss}>
          <Tag size={14} className={iconCss} aria-hidden />
          <span>
            <span className={compactStrongCss}>{label} from {who}</span>
            {" · "}
            <span className={strike ? strikeCss : undefined}>{summary}</span>
            {` · ${end}`}
          </span>
        </div>
      </div>
    );
  }

  /* ── live card ── */
  const expired = !isRequest && isOfferExpired(deal);
  const yourTurn = isRequest ? viewer === "freelancer" : deal.awaiting === viewer;
  const agreedByFreelancer = !isRequest && !!round!.accepts_previous;

  const time = clockTime(isRequest ? deal.created_at : round!.created_at ?? deal.created_at);
  const eyebrow = isRequest
    ? `Custom order request · from ${who} · ${time}`
    : agreedByFreelancer
      ? mine ? `You agreed to ${first}’s terms · ${time}` : `${first} agreed to your terms · ${time}`
      : `${roundTitle(round!)} · from ${who} · ${time}`;

  let chip = yourTurn ? "Your turn" : `Waiting for ${first}`;
  if (agreedByFreelancer && !yourTurn) chip = "Waiting for payment";
  if (expired) chip = "Expired";
  const chipTone = expired ? "off" : yourTurn ? "you" : "wait";

  let moneyLabel = "You pay";
  let moneyValue = fmtUsdShort(price);
  let moneySub = "";
  if (viewer === "client" && isRequest) moneyLabel = "Your budget";
  if (viewer === "freelancer") {
    if (isRequest) {
      moneyLabel = "Client’s budget";
      if (rate !== null) moneySub = `You’d receive ${fmtUsdShort(price * (1 - rate))} after the platform fee (${pct}%)`;
    } else if (rate !== null) {
      moneyLabel = "You’ll receive";
      moneyValue = fmtUsdShort(price * (1 - rate));
      moneySub = `${mine ? "Client" : first} pays ${fmtUsdShort(price)} · platform fee (${pct}%) ${fmtUsdShort(price * rate)}`;
    } else {
      moneyLabel = "Client pays";
    }
  }

  const scope = isRequest ? deal.description : round!.scope;
  const note = isRequest ? null : round!.note;

  let waiting = `Waiting for ${first} to reply. You’ll get a notification when they do.`;
  if (isRequest && mine) waiting = `Waiting for ${first}’s offer.`;
  if (agreedByFreelancer && mine) waiting = `Waiting for ${first} to pay. The order starts when they do.`;
  if (expired && mine) waiting = "This offer ran out of time.";

  const actions: React.ReactNode[] = [];
  if (viewer === "client" && yourTurn && !isRequest) {
    if (expired) {
      actions.push(<p key="exp" className={css({ textStyle: "ui", color: "ink2", flexBasis: "100%" })}>This offer ran out of time. Ask {first} for a new one in a message, or decline to close it.</p>);
    } else {
      actions.push(<button key="pay" type="button" className={btnCss({ tone: "primary" })} onClick={() => router.push(`/checkout/offer/${deal.id}`)}>Accept and pay {fmtUsdShort(price)}</button>);
      if (!deal.terms_agreed) actions.push(<button key="counter" type="button" className={btnCss({ tone: "outline" })} disabled={!!busy} onClick={() => onAnswer(deal)}>Counter</button>);
    }
    actions.push(
      <button key="decline" type="button" className={btnCss({ tone: "quiet" })} disabled={!!busy}
        onClick={() => run("decline", () => api.withdrawCustomOrder(deal.id), "Decline this offer? This closes the custom order and can’t be undone.")}>
        {busy === "decline" ? <Spinner size={16} /> : "Decline"}
      </button>,
    );
  }
  if (viewer === "freelancer" && yourTurn) {
    if (isRequest || expired) {
      actions.push(<button key="offer" type="button" className={btnCss({ tone: "primary" })} disabled={!!busy} onClick={() => onAnswer(deal)}>{isRequest ? "Send an offer" : "Send a new offer"}</button>);
    } else {
      actions.push(
        <button key="agree" type="button" className={btnCss({ tone: "primary" })} disabled={!!busy}
          onClick={() => run("agree", () => api.acceptCustomCounter(deal.id))}>
          {busy === "agree" ? <Spinner size={16} /> : `Agree to ${fmtUsdShort(price)}`}
        </button>,
        <button key="counter" type="button" className={btnCss({ tone: "outline" })} disabled={!!busy} onClick={() => onAnswer(deal)}>Counter</button>,
      );
    }
    actions.push(
      <button key="decline" type="button" className={btnCss({ tone: "quiet" })} disabled={!!busy}
        onClick={() => run("decline", () => api.declineCustomOrder(deal.id), `Decline this ${isRequest ? "request" : "counter-offer"}? This closes the custom order and can’t be undone.`)}>
        {busy === "decline" ? <Spinner size={16} /> : "Decline"}
      </button>,
    );
  }
  if (viewer === "freelancer" && !yourTurn && expired) {
    actions.push(<button key="resend" type="button" className={btnCss({ tone: "primary" })} onClick={() => onAnswer(deal)}>Send a new offer</button>);
  }
  if (viewer === "client" && isRequest && mine) {
    actions.push(
      <button key="withdraw" type="button" className={btnCss({ tone: "plain" })} disabled={!!busy}
        onClick={() => run("withdraw", () => api.withdrawCustomOrder(deal.id), "Withdraw this request? This closes it and can’t be undone.")}>
        {busy === "withdraw" ? <Spinner size={16} /> : "Withdraw request"}
      </button>,
    );
  }

  return (
    <div className={rowCss({ mine })}>
      <article className={cardCss({ yourTurn: yourTurn && !expired })} aria-label={eyebrow}>
        <div className={headCss}>
          <span className={eyebrowCss}><Tag size={14} className={iconCss} aria-hidden />{eyebrow}</span>
          <span className={toneChip({ tone: chipTone })}>{chip}</span>
        </div>
        <div className={bodyCss}>
          <div className={titleCss}>{deal.service.title ?? "Custom order"}</div>
          <div className={gridCss}>
            <div className={cellCss}><div className={cellKeyCss}>{isRequest ? "Budget" : "Price"}</div><div className={cellValCss}>{fmtUsdShort(price)}</div></div>
            <div className={cellCss}><div className={cellKeyCss}>Delivery</div><div className={cellValCss}>{dayWord(days)}</div></div>
            <div className={cellCss}><div className={cellKeyCss}>Revisions</div><div className={cellValCss}>{revisions == null ? "—" : revisions}</div></div>
          </div>
          {scope && <div className={scopeCss}>{scope}</div>}
          {note && <div className={noteCss}>“{note}”</div>}
          <div className={moneyRowCss}>
            <span className={moneyKeyCss}>{moneyLabel}</span>
            <span className={moneyValCss}>{moneyValue}</span>
          </div>
          {moneySub && <div className={moneySubCss}>{moneySub}</div>}
        </div>
        {!!viewer && !yourTurn && (
          <div className={waitingCss}><Clock size={14} className={waitingIconCss} aria-hidden />{waiting}</div>
        )}
        {actions.length > 0 && <div className={actionsCss}>{actions}</div>}
      </article>
    </div>
  );
}

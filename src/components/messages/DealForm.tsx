"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { css, cva } from "styled-system/css";
import { Spinner } from "@/components/ds";
import { api } from "@/lib/api";
import type { CustomOrder } from "@/types/customOrder";
import { useCoInvalidate } from "@/components/customOrders/hooks";
import { OFFER_DEFAULTS } from "@/components/customOrders/OfferComposer";
import { fmtUsdShort } from "@/components/customOrders/offerRounds";
import { firstNameOf } from "./chatKit";

const wrapCss = css({ borderWidth: "1px", borderStyle: "solid", borderColor: "borderStrong", borderRadius: "card", p: "14px 16px", display: "flex", flexDirection: "column", gap: "12px", bg: "surface" });
const headCss = css({ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" });
const titleCss = css({ textStyle: "body", fontWeight: 600, color: "ink" });
const closeCss = css({ w: "36px", h: "36px", border: "none", borderRadius: "tile", bg: "transparent", color: "ink2", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", _hover: { bg: "canvas" } });
const fieldsCss = css({ display: "flex", flexWrap: "wrap", gap: "10px" });
const labelCss = css({ flex: "1 1 80px", minW: 0, display: "flex", flexDirection: "column", gap: "4px", textStyle: "meta", color: "ink2" });
const fullLabelCss = css({ display: "flex", flexDirection: "column", gap: "4px", textStyle: "meta", color: "ink2" });
const inputCss = css({ w: "100%", minW: 0, boxSizing: "border-box", h: "40px", borderWidth: "1px", borderStyle: "solid", borderColor: "border", borderRadius: "input", px: "10px", textStyle: "inputSm", color: "ink", bg: "field", outline: "none", _focus: { borderColor: "accent", boxShadow: "focusRing" } });
const areaCss = css({ borderWidth: "1px", borderStyle: "solid", borderColor: "border", borderRadius: "input", px: "10px", py: "8px", textStyle: "inputSm", color: "ink", bg: "field", resize: "vertical", minH: "64px", outline: "none", _focus: { borderColor: "accent", boxShadow: "focusRing" } });
const footCss = css({ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "10px" });
const moneyCss = css({ textStyle: "ui", color: "ink2" });
const errorCss = css({ textStyle: "ui", color: "errorText" });
const btnRow = css({ display: "flex", gap: "8px" });
const btnCss = cva({
  base: { minH: "40px", px: "14px", borderRadius: "input", textStyle: "body", fontWeight: 600, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "6px", _disabled: { opacity: 0.55, cursor: "not-allowed" } },
  variants: {
    tone: {
      primary: { bg: "accent", color: "white", border: "none", _hover: { bg: "accentHover" } },
      outline: { bg: "surface", color: "ink", borderWidth: "1px", borderStyle: "solid", borderColor: "borderStrong", _hover: { bg: "canvas" } },
    },
  },
});

interface DealFormProps {
  deal: CustomOrder;
  commissionRate: number | null;
  onDone: () => void;
  onCancel: () => void;
}

/**
 * Answer a custom order from the chat: the client sends a counter-offer, the
 * freelancer sends an offer (first answer to a request, a counter to the
 * client's counter, or a fresh one after the old one ran out). Prefilled with
 * the newest terms; the API checks the rest (whose turn, a counter must change
 * something, the service's minimum budget).
 */
export default function DealForm({ deal, commissionRate, onDone, onCancel }: DealFormProps) {
  const invalidate = useCoInvalidate();
  const client = deal.viewer_role === "client";
  const first = firstNameOf(client ? deal.freelancer.name : deal.client.name);
  const last = deal.offers.length ? deal.offers[deal.offers.length - 1] : null;

  const [price, setPrice] = useState(String(last ? Number(last.total) : Number(deal.budget) || ""));
  const [days, setDays] = useState(String(last?.delivery_days ?? deal.desired_timeline_days ?? 7));
  const [revisions, setRevisions] = useState(String(last?.revisions ?? OFFER_DEFAULTS.revisions));
  const [scope, setScope] = useState(last?.scope ?? "");
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const priceNum = Math.max(0, Number(price) || 0);
  const rate = commissionRate;
  const title = client ? `Counter-offer to ${first}` : last ? `New offer to ${first}` : `Offer to ${first}`;
  const money = client
    ? `You pay ${fmtUsdShort(priceNum)}`
    : rate !== null
      ? `You’ll receive ${fmtUsdShort(priceNum * (1 - rate))} after the platform fee (${Math.round(rate * 100)}%)`
      : `Client pays ${fmtUsdShort(priceNum)}`;

  const submit = async () => {
    const dayNum = parseInt(days, 10);
    const revNum = revisions.trim() === "" ? null : parseInt(revisions, 10);
    if (!(priceNum > 0)) { setError("Enter a price."); return; }
    if (!(dayNum >= 1)) { setError("Delivery takes at least 1 day."); return; }
    if (!scope.trim()) { setError("Say what's included."); return; }
    setSending(true);
    setError(null);
    try {
      if (client) {
        await api.counterCustomOffer(deal.id, { scope: scope.trim(), price: priceNum, delivery_days: dayNum, revisions: revNum, note: note.trim() || null });
      } else {
        await api.sendCustomOffer(deal.id, {
          offer_scope: scope.trim(),
          offer_delivery_days: dayNum,
          offer_revisions: revNum,
          offer_note: note.trim() || null,
          offer_expires_in_days: OFFER_DEFAULTS.expiresInDays,
          is_split: false,
          milestones: [{ title: "Complete project", amount: priceNum, due_days: dayNum }],
        });
      }
      await invalidate();
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't send it. Please try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className={wrapCss}>
      <div className={headCss}>
        <span className={titleCss}>{title}</span>
        <button type="button" aria-label="Close" onClick={onCancel} className={closeCss}><X size={16} /></button>
      </div>
      <div className={fieldsCss}>
        <label className={labelCss}>Price ($)
          <input type="number" min={1} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} className={inputCss} />
        </label>
        <label className={labelCss}>Delivery (days)
          <input type="number" min={1} inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value)} className={inputCss} />
        </label>
        <label className={labelCss}>Revisions
          <input type="number" min={0} inputMode="numeric" value={revisions} onChange={(e) => setRevisions(e.target.value)} className={inputCss} />
        </label>
      </div>
      <label className={fullLabelCss}>What’s included
        <textarea rows={2} value={scope} onChange={(e) => setScope(e.target.value)} placeholder="For example: logo in 3 versions, print-ready files" className={areaCss} />
      </label>
      <label className={fullLabelCss}>Note (optional)
        <textarea rows={1} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Explain your price in a line" className={areaCss} />
      </label>
      {error && <p className={errorCss} role="alert">{error}</p>}
      <div className={footCss}>
        <span className={moneyCss}>{money}</span>
        <div className={btnRow}>
          <button type="button" onClick={onCancel} className={btnCss({ tone: "outline" })}>Cancel</button>
          <button type="button" onClick={submit} disabled={sending} className={btnCss({ tone: "primary" })}>
            {sending && <Spinner size={16} />}{client ? "Send counter-offer" : "Send offer"}
          </button>
        </div>
      </div>
    </div>
  );
}

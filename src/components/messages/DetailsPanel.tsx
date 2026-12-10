"use client";

import Link from "next/link";
import { FileText, Star } from "lucide-react";
import { css, cva } from "styled-system/css";
import { Avatar } from "@/components/ds";
import type { ConversationContext } from "@/types/message";
import type { CustomOrder } from "@/types/customOrder";
import { orderRef } from "@/components/admin/format";
import { fmtUsdShort, isOfferExpired } from "@/components/customOrders/offerRounds";
import { firstNameOf, orderRoute, orderStatus, otherRoleWord, sectionLabel, shortDate, toneChip } from "./chatKit";
import { openDeal } from "./chatTimeline";

const rootCss = css({ display: "flex", flexDirection: "column", gap: "24px", p: "24px 20px" });
const personCss = css({ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: "6px" });
const personNameCss = css({ textStyle: "lead", fontWeight: 600, color: "ink", mt: "4px" });
const personRoleCss = css({ textStyle: "ui", color: "ink2" });
const statsCss = css({ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "6px", mt: "4px" });
const statCss = css({ display: "inline-flex", alignItems: "center", gap: "4px", textStyle: "meta", bg: "canvas", borderRadius: "pill", px: "10px", py: "4px", color: "ink2" });
const starCss = css({ color: "warning", fill: "warning" });
const profileLinkCss = css({ mt: "8px", w: "100%", minH: "40px", display: "flex", alignItems: "center", justifyContent: "center", borderWidth: "1px", borderStyle: "solid", borderColor: "borderStrong", borderRadius: "input", textStyle: "body", fontWeight: 600, textDecoration: "none", boxSizing: "border-box", _hover: { bg: "canvas" } });
const sectionCss = css({ display: "flex", flexDirection: "column", gap: "10px" });
const boxCss = cva({
  base: { borderWidth: "1px", borderStyle: "solid", borderRadius: "cardSm", p: "12px 14px", display: "flex", flexDirection: "column", gap: "8px" },
  variants: { tone: { you: { borderColor: "rgba(0, 113, 227, 0.35)" }, plain: { borderColor: "hairline" }, empty: { borderStyle: "dashed", borderColor: "hairlineStrong" } } },
});
const boxHeadCss = css({ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px" });
const boxTitleCss = css({ textStyle: "body", fontWeight: 600, color: "ink" });
const kvCss = css({ display: "flex", justifyContent: "space-between", gap: "8px", textStyle: "ui" });
const kCss = css({ color: "ink2" });
const vCss = css({ fontWeight: 600, color: "ink", fontVariantNumeric: "tabular-nums" });
const hintCss = css({ textStyle: "meta", color: "ink2" });
const emptyTextCss = css({ textStyle: "ui", color: "ink2" });
const ctaCss = css({ minH: "40px", border: "none", borderRadius: "input", bg: "accent", color: "white", textStyle: "body", fontWeight: 600, cursor: "pointer", _hover: { bg: "accentHover" } });
const listRowCss = css({ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", py: "8px", borderBottomWidth: "1px", borderBottomStyle: "solid", borderBottomColor: "hairline", textDecoration: "none", _hover: { "& .t": { textDecoration: "underline" } } });
const listMainCss = css({ minW: 0 });
const listTitleBlockCss = css({ display: "block", textStyle: "ui", fontWeight: 600, color: "ink", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" });
const fileTitleCss = css({ display: "block", textStyle: "ui", fontWeight: 500, color: "ink", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" });
const listSubCss = css({ textStyle: "meta", color: "ink2", fontVariantNumeric: "tabular-nums" });
const fileRowCss = css({ display: "flex", alignItems: "center", gap: "10px", textDecoration: "none", py: "2px", _hover: { "& .t": { textDecoration: "underline" } } });
const fileIconCss = css({ flexShrink: 0, w: "32px", h: "32px", borderRadius: "tile", bg: "rgba(0, 113, 227, 0.08)", color: "accent", display: "flex", alignItems: "center", justifyContent: "center" });
const openLinkCss = css({ alignSelf: "flex-start", textStyle: "ui", fontWeight: 600, textDecoration: "none", "& span": { color: "accent" } });

interface DetailsPanelProps {
  context: ConversationContext | undefined;
  viewerUserId: number | undefined;
  /** Starts a new custom order: a request (client) or a direct offer (freelancer). */
  onStartDeal?: () => void;
  startLabel?: string | null;
}

function dealFacts(deal: CustomOrder) {
  const last = deal.offers.length ? deal.offers[deal.offers.length - 1] : null;
  return {
    price: last ? Number(last.total) : Number(deal.budget),
    days: last ? last.delivery_days : deal.desired_timeline_days,
    revisions: last ? last.revisions : null,
    offers: deal.offers.length,
  };
}

/** The right-hand column: who this is, the deal in progress, every order together, shared files. */
export default function DetailsPanel({ context, viewerUserId, onStartDeal, startLabel }: DetailsPanelProps) {
  if (!context) return <div className={rootCss}><p className={emptyTextCss}>Loading…</p></div>;
  const { other, orders, deals, files } = context;
  const first = firstNameOf(other.name);
  const role = otherRoleWord(context);
  const deal = openDeal(deals);
  const runningOrder = !deal ? orders.find((o) => !["completed", "cancelled"].includes(o.status)) : undefined;

  let dealChip = "";
  let dealTone: "you" | "wait" | "off" = "wait";
  let dealText = "";
  if (deal) {
    const viewer = deal.viewer_role;
    const expired = deal.status === "offered" && isOfferExpired(deal);
    const yourTurn = deal.status === "pending" ? viewer === "freelancer" : deal.awaiting === viewer;
    dealChip = expired ? "Expired" : yourTurn ? "Your turn" : deal.terms_agreed && viewer === "freelancer" ? "Waiting for payment" : "Waiting";
    dealTone = expired ? "off" : yourTurn ? "you" : "wait";
    if (expired) dealText = "The latest offer ran out of time.";
    else if (yourTurn) dealText = viewer === "client" ? (deal.terms_agreed ? `${first} agreed. Pay to start the order.` : "Accept and pay, counter, or decline on the card.") : deal.status === "pending" ? "Answer with an offer, or decline." : "Agree, counter, or decline on the card.";
    else dealText = deal.terms_agreed ? `You agreed. ${first} pays to start the order.` : `Waiting for ${first}. You’ll get a notification.`;
  }
  const facts = deal ? dealFacts(deal) : null;

  return (
    <div className={rootCss}>
      <div className={personCss}>
        <Avatar src={other.avatar_url || undefined} name={other.name} px={64} />
        <div className={personNameCss}>{other.name}</div>
        {(role || other.location) && <div className={personRoleCss}>{[role, other.location].filter(Boolean).join(" · ")}</div>}
        <div className={statsCss}>
          {other.freelancer && other.freelancer.rating_count > 0 && (
            <span className={statCss}><Star size={12} className={starCss} aria-hidden />{Number(other.freelancer.rating_average ?? 0).toFixed(1)} · {other.freelancer.rating_count} {other.freelancer.rating_count === 1 ? "review" : "reviews"}</span>
          )}
          {other.freelancer && other.freelancer.completed_orders_count > 0 && (
            <span className={statCss}>{other.freelancer.completed_orders_count} orders completed</span>
          )}
          <span className={statCss}>On KickAir since {new Date(other.member_since).toLocaleDateString("en-US", { month: "short", year: "numeric" })}</span>
        </div>
        {other.freelancer && (
          <Link href={`/find-freelancer/${other.freelancer.profile_id}`} className={profileLinkCss}>View profile</Link>
        )}
      </div>

      <section className={sectionCss} aria-label="Current deal">
        <div className={sectionLabel}>Current deal</div>
        {deal && facts && (
          <div className={boxCss({ tone: dealTone === "you" ? "you" : "plain" })}>
            <div className={boxHeadCss}>
              <span className={boxTitleCss}>{deal.service.title ?? "Custom order"}</span>
              <span className={toneChip({ tone: dealTone })}>{dealChip}</span>
            </div>
            <div className={kvCss}><span className={kCss}>{deal.offers.length ? "Price" : "Budget"}</span><span className={vCss}>{fmtUsdShort(facts.price)}</span></div>
            <div className={kvCss}><span className={kCss}>Delivery</span><span className={vCss}>{facts.days == null ? "Flexible" : `${facts.days} ${facts.days === 1 ? "day" : "days"}`}</span></div>
            <div className={kvCss}><span className={kCss}>Revisions</span><span className={vCss}>{facts.revisions == null ? "—" : facts.revisions}</span></div>
            {facts.offers > 0 && <div className={kvCss}><span className={kCss}>Offers so far</span><span className={vCss}>{facts.offers}</span></div>}
            <p className={hintCss}>{dealText}</p>
          </div>
        )}
        {!deal && runningOrder && (
          <div className={boxCss({ tone: "plain" })}>
            <div className={boxHeadCss}>
              <span className={boxTitleCss}>{runningOrder.title ?? "Order"}</span>
              <span className={toneChip({ tone: orderStatus(runningOrder.status).tone })}>{orderStatus(runningOrder.status).label}</span>
            </div>
            <p className={hintCss}>{orderRef(runningOrder.id)} · {fmtUsdShort(runningOrder.price)}{runningOrder.due_date ? ` · due ${shortDate(runningOrder.due_date)}` : ""}</p>
            <Link href={orderRoute(runningOrder.id, runningOrder.viewer_role)} className={openLinkCss}><span>Open order ›</span></Link>
          </div>
        )}
        {!deal && !runningOrder && (
          <div className={boxCss({ tone: "empty" })}>
            <span className={emptyTextCss}>No open deal with {first} right now.</span>
            {onStartDeal && startLabel && <button type="button" onClick={onStartDeal} className={ctaCss}>{startLabel}</button>}
          </div>
        )}
      </section>

      <section className={sectionCss} aria-label="Orders together">
        <div className={sectionLabel}>Orders together · {orders.length}</div>
        {orders.length === 0 && <span className={emptyTextCss}>No orders yet.</span>}
        <div>
          {orders.map((order) => {
            const status = orderStatus(order.status);
            return (
              <Link key={order.id} href={orderRoute(order.id, order.viewer_role)} className={listRowCss}>
                <span className={listMainCss}>
                  <span className={`${listTitleBlockCss} t`}>{order.title ?? "Order"}</span>
                  <span className={listSubCss}>{orderRef(order.id)} · {fmtUsdShort(order.price)}</span>
                </span>
                <span className={toneChip({ tone: status.tone })}>{status.label}</span>
              </Link>
            );
          })}
        </div>
      </section>

      <section className={sectionCss} aria-label="Shared files">
        <div className={sectionLabel}>Shared files · {files.length}</div>
        {files.length === 0 && <span className={emptyTextCss}>No files yet.</span>}
        {files.map((file) => (
          <a key={file.id} href={file.url} target="_blank" rel="noopener noreferrer" className={fileRowCss}>
            <span className={fileIconCss}><FileText size={16} aria-hidden /></span>
            <span className={listMainCss}>
              <span className={`${fileTitleCss} t`}>{file.name}</span>
              <span className={listSubCss}>{shortDate(file.created_at)} · from {file.sender_id === viewerUserId ? "you" : first}</span>
            </span>
          </a>
        ))}
      </section>
    </div>
  );
}

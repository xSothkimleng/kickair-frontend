"use client";

import Link from "next/link";
import { Check, FileText, Package } from "lucide-react";
import { css, cva } from "styled-system/css";
import { Avatar } from "@/components/ds";
import type { ConversationContextOrder, ConversationOrderEvent, Message } from "@/types/message";
import type { CustomOrder } from "@/types/customOrder";
import { orderRef } from "@/components/admin/format";
import { fmtUsdShort } from "@/components/customOrders/offerRounds";
import { clockTime, eventLabel, eventTone, firstNameOf, orderRoute, orderStatus, shortDate, stepLine, toneChip } from "./chatKit";

/* ── date divider ── */
const dividerCss = css({ display: "flex", alignItems: "center", gap: "12px", mt: "18px", mb: "4px" });
const ruleCss = css({ flex: 1, h: "1px", bg: "hairline" });
const dividerTextCss = css({ textStyle: "meta", fontWeight: 500, color: "ink2" });

export function DateDivider({ label }: { label: string }) {
  return (
    <div className={dividerCss} role="separator" aria-label={label}>
      <span className={ruleCss} />
      <span className={dividerTextCss}>{label}</span>
      <span className={ruleCss} />
    </div>
  );
}

/* ── message ── */
const msgRowCss = cva({
  base: { display: "flex", gap: "10px", alignItems: "flex-start" },
  variants: {
    mine: { true: { justifyContent: "flex-end" }, false: { justifyContent: "flex-start" } },
    head: { true: { mt: "14px" }, false: { mt: "4px" } },
  },
});
const msgColCss = cva({
  base: { minW: 0, display: "flex", flexDirection: "column", gap: "4px", maxW: { base: "86%", md: "560px" } },
  variants: { mine: { true: { alignItems: "flex-end" }, false: { alignItems: "flex-start" } } },
});
const avatarSlotCss = css({ w: "32px", flexShrink: 0 });
const headLineCss = css({ display: "flex", gap: "8px", alignItems: "baseline" });
const nameCss = css({ textStyle: "ui", fontWeight: 600, color: "ink" });
const timeCss = css({ textStyle: "meta", color: "ink2" });
const boxCss = cva({
  base: { borderWidth: "1px", borderStyle: "solid", borderRadius: "cardSm", px: "13px", py: "9px", textStyle: "body", color: "ink", whiteSpace: "pre-wrap", overflowWrap: "anywhere" },
  variants: {
    mine: {
      true: { bg: "#EAF3FE", borderColor: "rgba(0, 113, 227, 0.14)" },
      false: { bg: "surface", borderColor: "hairline" },
    },
  },
});
// globals.css colours every <a> with `inherit !important`-strength, so the link text colour sits on a child span.
const fileCss = cva({
  base: { display: "flex", alignItems: "center", gap: "10px", borderWidth: "1px", borderStyle: "solid", borderRadius: "cardSm", px: "12px", py: "8px", textDecoration: "none", maxW: "100%" },
  variants: {
    mine: {
      true: { bg: "#EAF3FE", borderColor: "rgba(0, 113, 227, 0.14)" },
      false: { bg: "surface", borderColor: "hairline" },
    },
  },
});
const fileNameCss = css({ textStyle: "ui", fontWeight: 500, color: "ink", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" });
const fileIconCss = css({ color: "accent", flexShrink: 0 });
const readCss = css({ textStyle: "micro", color: "ink2" });

export function MessageRow({ message, showHead }: { message: Message; showHead: boolean }) {
  const mine = message.is_mine;
  const hasFile = message.type === "file" && !!message.file_url;
  return (
    <div className={msgRowCss({ mine, head: showHead })}>
      {!mine && (showHead
        ? <Avatar src={message.sender.avatar_url || undefined} name={message.sender.name} px={32} />
        : <span className={avatarSlotCss} />)}
      <div className={msgColCss({ mine })}>
        {showHead && (
          <div className={headLineCss}>
            {mine ? <><span className={timeCss}>{clockTime(message.created_at)}</span><span className={nameCss}>You</span></>
              : <><span className={nameCss}>{firstNameOf(message.sender.name)}</span><span className={timeCss}>{clockTime(message.created_at)}</span></>}
          </div>
        )}
        {hasFile && (
          <a href={message.file_url!} target="_blank" rel="noopener noreferrer" className={fileCss({ mine })}>
            <FileText size={18} className={fileIconCss} aria-hidden />
            <span className={fileNameCss}>{message.file_name || "Attachment"}</span>
          </a>
        )}
        {message.body && message.type !== "system" && <div className={boxCss({ mine })}>{message.body}</div>}
        {message.type === "system" && message.body && <span className={readCss}>{message.body}</span>}
        {mine && message.read_at && <span className={readCss}>Seen</span>}
      </div>
    </div>
  );
}

/* ── order card ── */
const orderRowCss = css({ display: "flex", justifyContent: "center", mt: "14px" });
const orderCardCss = css({ w: "100%", maxW: "520px", bg: "surface", borderWidth: "1px", borderStyle: "solid", borderColor: "hairline", borderRadius: "card", p: "14px 16px", display: "flex", flexDirection: "column", gap: "10px", boxSizing: "border-box" });
const orderTopCss = css({ display: "flex", alignItems: "center", gap: "12px" });
const orderIconCss = css({ flexShrink: 0, w: "36px", h: "36px", borderRadius: "tile", bg: "fill", color: "ink2", display: "flex", alignItems: "center", justifyContent: "center" });
const orderMidCss = css({ flex: 1, minW: 0 });
const orderRefCss = css({ textStyle: "meta", color: "ink2", fontVariantNumeric: "tabular-nums" });
const orderTitleCss = css({ textStyle: "body", fontWeight: 600, color: "ink", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" });
const orderFactsCss = css({ display: "flex", flexWrap: "wrap", gap: "4px 16px", textStyle: "ui", color: "ink2", fontVariantNumeric: "tabular-nums" });
const orderNoteCss = css({ bg: "canvas", borderRadius: "tile", px: "12px", py: "8px", textStyle: "ui", color: "ink", whiteSpace: "pre-wrap", overflowWrap: "anywhere" });
const orderNoteKeyCss = css({ fontWeight: 600 });
const openLinkCss = css({ alignSelf: "flex-start", textStyle: "ui", fontWeight: 600, textDecoration: "none", py: "4px", "& span": { color: "accent" }, _hover: { "& span": { textDecoration: "underline" } } });

export function OrderCard({ order, otherFirst }: { order: ConversationContextOrder; otherFirst: string }) {
  const status = orderStatus(order.status);
  const client = order.viewer_role === "client";
  const open = !["completed", "cancelled"].includes(order.status);
  return (
    <div className={orderRowCss}>
      <article className={orderCardCss} aria-label={`Order ${orderRef(order.id)}`}>
        <div className={orderTopCss}>
          <span className={orderIconCss}><Package size={18} aria-hidden /></span>
          <div className={orderMidCss}>
            <div className={orderRefCss}>Order {orderRef(order.id)}</div>
            <div className={orderTitleCss}>{order.title ?? "Order"}</div>
          </div>
          <span className={toneChip({ tone: status.tone })}>{status.label}</span>
        </div>
        <div className={orderFactsCss}>
          <span>{client ? "You paid" : "Price"} {fmtUsdShort(order.price)}</span>
          {order.due_date && open && <span>Due {shortDate(order.due_date)}</span>}
          <span>Started {shortDate(order.created_at)}</span>
        </div>
        {order.client_note && (
          <div className={orderNoteCss}>
            <span className={orderNoteKeyCss}>{client ? "Your note:" : `${otherFirst}’s note:`}</span> {order.client_note}
          </div>
        )}
        <Link href={orderRoute(order.id, order.viewer_role)} className={openLinkCss}><span>Open order ›</span></Link>
      </article>
    </div>
  );
}

/* ── quiet step line ── */
const stepRowCss = css({ display: "flex", justifyContent: "center", mt: "8px" });
const stepLinkCss = css({ textDecoration: "none", maxW: "100%" });
const stepTextCss = css({ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" });

export function StepLine({ event, viewerRole }: { event: ConversationOrderEvent; viewerRole: "client" | "freelancer" }) {
  return (
    <div className={stepRowCss}>
      <Link href={orderRoute(event.order_id, viewerRole)} className={stepLinkCss}>
        <span className={stepLine({ tone: eventTone(event.event_type) })}>
          <Check size={12} aria-hidden />
          <span className={stepTextCss} title={event.order_title}>{eventLabel(event.event_type)} · {orderRef(event.order_id)} · {clockTime(event.created_at)}</span>
        </span>
      </Link>
    </div>
  );
}

/** "Custom order closed" line after a declined, withdrawn or expired negotiation. */
export function DealEndLine({ deal }: { deal: CustomOrder }) {
  const viewer = deal.viewer_role;
  const first = firstNameOf(viewer === "freelancer" ? deal.client.name : deal.freelancer.name);
  // Clients decline through "withdraw"; freelancers through "decline".
  const byViewer = (deal.status === "withdrawn" && viewer === "client") || (deal.status === "declined" && viewer === "freelancer");
  const text = deal.status === "expired" ? "Offer expired" : byViewer ? "You declined" : `${first} declined`;
  return (
    <div className={stepRowCss}>
      <span className={stepLine({ tone: "off" })}>
        <span className={stepTextCss}>{text} · {deal.service.title ?? "custom order"} · closed</span>
      </span>
    </div>
  );
}

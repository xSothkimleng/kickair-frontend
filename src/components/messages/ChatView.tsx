"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowUp, FileUp, MessageSquare, PanelRight, Plus, Tag } from "lucide-react";
import { css, cva } from "styled-system/css";
import { Avatar, Menu, Spinner, toast, type MenuItemDef } from "@/components/ds";
import type { Conversation, ConversationContext, ConversationOrderEvent, Message } from "@/types/message";
import type { CustomOrder } from "@/types/customOrder";
import { useCommissionRate } from "@/hooks/useCommissionRate";
import { isOfferExpired } from "@/components/customOrders/offerRounds";
import { plural } from "@/lib/format";
import { buildTimeline, openDeal } from "./chatTimeline";
import { DateDivider, DealEndLine, MessageRow, OrderCard, StepLine } from "./ChatItems";
import DealCard from "./DealCard";
import DealForm from "./DealForm";
import { firstNameOf, otherRoleWord } from "./chatKit";

/* ── empty state ── */
const emptyRootCss = css({ flex: 1, minW: 0, display: "flex", alignItems: "center", justifyContent: "center", bg: "surface2", p: "24px" });
const emptyInnerCss = css({ textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: "6px" });
const emptyIconCss = css({ w: "48px", h: "48px", borderRadius: "pill", bg: "fill", color: "ink3", display: "flex", alignItems: "center", justifyContent: "center", mb: "8px" });
const emptyTitleCss = css({ textStyle: "lead", fontWeight: 600, color: "ink" });
const emptyCopyCss = css({ textStyle: "ui", color: "ink2", maxW: "320px" });

/* ── shell ── */
const rootCss = css({ flex: 1, minW: 0, minH: 0, h: "100%", display: "flex", flexDirection: "column", bg: "surface2" });
const headerCss = css({ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", px: { base: "12px", md: "20px" }, py: "12px", bg: "surface", borderBottomWidth: "1px", borderBottomStyle: "solid", borderBottomColor: "hairline" });
const identityCss = css({ display: "flex", alignItems: "center", gap: "12px", minW: 0 });
const identityTextCss = css({ minW: 0 });
const backBtnCss = css({ display: { base: "inline-flex", md: "none" }, alignItems: "center", justifyContent: "center", w: "40px", h: "40px", ml: "-6px", border: "none", borderRadius: "pill", bg: "transparent", color: "ink", cursor: "pointer", flexShrink: 0, _hover: { bg: "canvas" } });
const nameCss = css({ textStyle: "body", fontWeight: 600, color: "ink", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" });
const subCss = css({ textStyle: "meta", color: "ink2", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" });
const detailsBtnCss = cva({
  base: { w: "40px", h: "40px", flexShrink: 0, borderWidth: "1px", borderStyle: "solid", borderRadius: "tile", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" },
  variants: {
    on: {
      true: { bg: "rgba(0, 113, 227, 0.08)", borderColor: "rgba(0, 113, 227, 0.25)", color: "accent" },
      false: { bg: "surface", borderColor: "hairlineStrong", color: "ink2", _hover: { bg: "canvas" } },
    },
  },
});

/* ── stream ── */
const streamCss = css({ flex: 1, minH: 0, overflowY: "auto", px: { base: "12px", md: "24px" }, pt: "8px", pb: "20px", display: "flex", flexDirection: "column" });
const loadingCss = css({ display: "flex", justifyContent: "center", py: "32px", color: "accent" });
const noMessagesCss = css({ m: "auto", textStyle: "ui", color: "ink2", textAlign: "center", maxW: "320px" });

/* ── composer ── */
// Shrinks and scrolls only when the offer form is taller than the screen allows.
const composerWrapCss = css({ minH: 0, flexShrink: 1, overflowY: "auto", px: { base: "12px", md: "20px" }, pt: "12px", pb: "16px", bg: "surface", borderTopWidth: "1px", borderTopStyle: "solid", borderTopColor: "hairline" });
const boxCss = css({ borderWidth: "1px", borderStyle: "solid", borderColor: "border", borderRadius: "card", px: "12px", pt: "10px", pb: "8px", display: "flex", flexDirection: "column", gap: "6px", bg: "surface", _focusWithin: { borderColor: "borderStrong", boxShadow: "focusRing" } });
const textareaCss = css({ display: "block", w: "100%", boxSizing: "border-box", border: "none", outline: "none", boxShadow: "none", appearance: "none", resize: "none", bg: "transparent", p: 0, m: 0, textStyle: "input", color: "ink", overflowY: "hidden", _placeholder: { color: "ink3", opacity: 1 } });
const composerFootCss = css({ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" });
const plusBtnCss = css({ w: "36px", h: "36px", borderWidth: "1px", borderStyle: "solid", borderColor: "hairlineStrong", borderRadius: "pill", bg: "surface", color: "ink", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", _hover: { bg: "canvas" }, _disabled: { opacity: 0.5, cursor: "not-allowed" } });
const sendRowCss = css({ display: "flex", alignItems: "center", gap: "10px" });
const hintCss = css({ display: { base: "none", sm: "inline" }, textStyle: "meta", color: "ink3" });
const sendBtnCss = css({ w: "36px", h: "36px", border: "none", borderRadius: "pill", bg: "accent", color: "white", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", _hover: { bg: "accentHover" }, _disabled: { bg: "fill", color: "ink3", cursor: "default" } });
const menuLabelCss = css({ display: "flex", flexDirection: "column", py: "2px" });
const menuTitleCss = css({ textStyle: "ui", fontWeight: 600, color: "ink" });
const menuSubCss = css({ textStyle: "meta", color: "ink2" });

const ATTACHMENT_ACCEPT = ".jpg,.jpeg,.png,.gif,.webp,.pdf,.doc,.docx,.zip";
const ATTACHMENT_MAX_BYTES = 10 * 1024 * 1024;
const COMPOSER_MAX_ROWS = 6;

interface ChatViewProps {
  conversation: Conversation | null;
  messages: Message[];
  loading: boolean;
  sending: boolean;
  onSendMessage: (body: string, file?: File) => Promise<void>;
  /** The space the page was opened from; used where an order doesn't say the viewer's side. */
  viewerRole: "client" | "freelancer";
  context: ConversationContext | undefined;
  orderEvents: ConversationOrderEvent[];
  /** Re-reads the cards after a custom-order action. */
  onRefresh: () => void;
  detailsOpen: boolean;
  onToggleDetails: () => void;
  /** Starts a request on one of the other person's services (clients). */
  onRequest: (serviceId: number) => void;
  /** Opens a direct custom offer to this client (freelancers). */
  onOffer: () => void;
  /** Shows a back button on phones, where the chat replaces the list. */
  onBack?: () => void;
}

function menuLabel(title: string, sub: string) {
  return (
    <span className={menuLabelCss}>
      <span className={menuTitleCss}>{title}</span>
      <span className={menuSubCss}>{sub}</span>
    </span>
  );
}

/** Whose move it is on an open custom order, and whether the viewer can answer it with the form. */
export function dealTurn(deal: CustomOrder) {
  const role = deal.viewer_role;
  const expired = deal.status === "offered" && isOfferExpired(deal);
  const yourTurn = !!role && (deal.status === "pending" ? role === "freelancer" : deal.awaiting === role);
  const canAnswer = role === "freelancer" ? yourTurn || expired : role === "client" && yourTurn && !expired && !deal.terms_agreed;
  return { yourTurn, expired, canAnswer };
}

/**
 * The middle column: one thread with this person. Messages, a card for each
 * order (its later steps as quiet lines), and custom-order negotiations as cards
 * that can be answered right here.
 */
export default function ChatView({
  conversation, messages, loading, sending, onSendMessage, viewerRole, context, orderEvents, onRefresh,
  detailsOpen, onToggleDetails, onRequest, onOffer, onBack,
}: ChatViewProps) {
  const commissionRate = useCommissionRate();
  const [messageText, setMessageText] = useState("");
  // The deal being answered, tied to the chat it was opened in so it never follows you elsewhere.
  const [answer, setAnswer] = useState<{ dealId: number; conversationId: number } | null>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const streamRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const nearBottomRef = useRef(true);
  const justSentRef = useRef(false);
  const lastConversationRef = useRef<number | null>(null);

  const conversationId = conversation?.id ?? null;
  const deals = context?.deals ?? [];
  const orders = context?.orders ?? [];
  const answering = answer && answer.conversationId === conversationId ? deals.find((d) => d.id === answer.dealId) ?? null : null;
  const items = buildTimeline(messages, orderEvents, orders, deals);
  const sideOf = new Map(orders.map((o) => [o.id, o.viewer_role] as const));
  const otherName = context?.other.name ?? conversation?.other_participant?.name ?? "";
  const first = firstNameOf(otherName);
  const live = openDeal(deals);

  // Grow the composer with its text, then scroll inside it.
  useLayoutEffect(() => {
    const el = composerRef.current;
    if (!el) return;
    const lineHeight = parseFloat(getComputedStyle(el).lineHeight) || 20;
    const max = COMPOSER_MAX_ROWS * lineHeight;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, max)}px`;
    el.style.overflowY = el.scrollHeight > max ? "auto" : "hidden";
  }, [messageText, answering]);

  // Keep the newest item in view. Only the stream scrolls, never the page:
  // opening a chat jumps to the bottom; new items follow along only when the
  // reader is already near the bottom; sending always scrolls down.
  const handleStreamScroll = () => {
    const el = streamRef.current;
    if (el) nearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
  };
  useLayoutEffect(() => {
    const el = streamRef.current;
    if (!el || loading || !conversationId) return;
    const opened = lastConversationRef.current !== conversationId;
    if (opened || justSentRef.current || nearBottomRef.current) {
      el.scrollTo({ top: el.scrollHeight, behavior: opened ? "instant" : "smooth" });
      nearBottomRef.current = true;
    }
    lastConversationRef.current = conversationId;
    justSentRef.current = false;
  }, [conversationId, loading, items.length, answering]);

  if (!conversation) {
    return (
      <div className={emptyRootCss}>
        <div className={emptyInnerCss}>
          <span className={emptyIconCss}><MessageSquare size={22} /></span>
          <p className={emptyTitleCss}>Pick a chat</p>
          <p className={emptyCopyCss}>Your messages, custom offers and orders with each person are kept together in one chat.</p>
        </div>
      </div>
    );
  }

  const handleSend = async () => {
    if (!messageText.trim() || sending) return;
    const text = messageText;
    setMessageText("");
    justSentRef.current = true;
    await onSendMessage(text);
  };

  // A file is sent straight away, with whatever is typed as its caption.
  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > ATTACHMENT_MAX_BYTES) {
      toast.error("That file is larger than 10 MB.");
      return;
    }
    const caption = messageText;
    setMessageText("");
    justSentRef.current = true;
    await onSendMessage(caption, file);
  };

  const startAnswer = (deal: CustomOrder) => {
    if (conversationId === null) return;
    setAnswer({ dealId: deal.id, conversationId });
    justSentRef.current = true;
  };

  // The "+" menu: answer the open custom order when it's your move, start a new one, or attach a file.
  const answerTitle = live?.viewer_role === "client" ? "Counter-offer" : live?.status === "pending" ? "Send an offer" : "Send a new offer";
  const services = context?.viewer.can_request ? context.other.request_services : [];
  const canAnswerLive = !!live && dealTurn(live).canAnswer;
  const canOffer = !!context?.viewer.can_offer;
  const dealItems: MenuItemDef[] = [
    ...(live && canAnswerLive
      ? [{ value: "answer", icon: <Tag size={16} />, label: menuLabel(answerTitle, `Reply to ${first} on “${live.service.title ?? "Custom order"}”`), onSelect: () => startAnswer(live) }]
      : []),
    ...services.map((s) => ({
      value: `request-${s.id}`,
      icon: <Tag size={16} />,
      label: menuLabel("Request a custom order", services.length > 1 ? `On “${s.title}”` : `Tell ${first} what you need and get a price`),
      onSelect: () => onRequest(s.id),
    })),
    ...(canOffer
      ? [{ value: "offer", icon: <Tag size={16} />, label: menuLabel("Send a custom offer", `Set a price, delivery time and revisions for ${first}`), onSelect: onOffer }]
      : []),
  ];
  const menu: MenuItemDef[] = [
    ...dealItems,
    {
      value: "file",
      icon: <FileUp size={16} />,
      label: menuLabel("Attach a file", "Photos, PDF, Word or ZIP, up to 10 MB"),
      onSelect: () => fileInputRef.current?.click(),
      separatorBefore: canAnswerLive || services.length > 0 || canOffer,
    },
  ];

  const other = context?.other;
  const roleWord = context ? otherRoleWord(context) : null;
  const sub = [
    roleWord,
    context ? `${plural(context.orders.length, "order")} together` : null,
    deals.some((d) => d.status === "pending" || (d.status === "offered" && !isOfferExpired(d))) ? "Custom offer open" : null,
  ].filter(Boolean).join(" · ");

  const canSend = !!messageText.trim() && !sending;

  return (
    <div className={rootCss}>
      <div className={headerCss}>
        <div className={identityCss}>
          {onBack && (
            <button type="button" onClick={onBack} aria-label="Back to chats" className={backBtnCss}>
              <ArrowLeft size={20} />
            </button>
          )}
          <Avatar src={other?.avatar_url ?? conversation.other_participant?.avatar_url ?? undefined} name={otherName || "?"} px={40} />
          <div className={identityTextCss}>
            <div className={nameCss}>{otherName || "Deleted user"}</div>
            {sub && <div className={subCss}>{sub}</div>}
          </div>
        </div>
        <button
          type="button"
          onClick={onToggleDetails}
          aria-label={detailsOpen ? "Hide details" : "Show details"}
          aria-pressed={detailsOpen}
          className={detailsBtnCss({ on: detailsOpen })}>
          <PanelRight size={18} />
        </button>
      </div>

      <div ref={streamRef} onScroll={handleStreamScroll} className={streamCss}>
        {loading && items.length === 0 ? (
          <div className={loadingCss}><Spinner size={24} /></div>
        ) : items.length === 0 ? (
          <p className={noMessagesCss}>No messages yet. Say hello, or use + to ask for a custom order.</p>
        ) : (
          items.map((item) => {
            switch (item.kind) {
              case "date":
                return <DateDivider key={item.key} label={item.label} />;
              case "message":
                return <MessageRow key={item.key} message={item.message} showHead={item.showHead} />;
              case "event":
                return <StepLine key={item.key} event={item.event} viewerRole={sideOf.get(item.event.order_id) ?? viewerRole} />;
              case "order":
                return <OrderCard key={item.key} order={item.order} otherFirst={first} />;
              case "request":
                return <DealCard key={item.key} deal={item.deal} index={-1} live={item.live} commissionRate={commissionRate} onAnswer={startAnswer} onChanged={onRefresh} />;
              case "round":
                return <DealCard key={item.key} deal={item.deal} index={item.index} live={item.live} commissionRate={commissionRate} onAnswer={startAnswer} onChanged={onRefresh} />;
              case "dealEnd":
                return <DealEndLine key={item.key} deal={item.deal} />;
            }
          })
        )}
      </div>

      <div className={composerWrapCss}>
        <input ref={fileInputRef} type="file" hidden accept={ATTACHMENT_ACCEPT} onChange={handleFile} />
        {answering ? (
          <DealForm
            key={answering.id}
            deal={answering}
            commissionRate={commissionRate}
            onCancel={() => setAnswer(null)}
            onDone={() => {
              setAnswer(null);
              justSentRef.current = true;
              onRefresh();
            }}
          />
        ) : (
          <div className={boxCss}>
            <textarea
              ref={composerRef}
              rows={2}
              aria-label={`Message ${first}`}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder={`Message ${first}…`}
              className={textareaCss}
            />
            <div className={composerFootCss}>
              <Menu
                trigger={
                  <button type="button" aria-label="Offers and files" disabled={sending} className={plusBtnCss}>
                    <Plus size={18} />
                  </button>
                }
                items={menu}
              />
              <div className={sendRowCss}>
                <span className={hintCss}>Enter to send · Shift+Enter for a new line</span>
                <button type="button" aria-label="Send" onClick={handleSend} disabled={!canSend} className={sendBtnCss}>
                  {sending ? <Spinner size={16} /> : <ArrowUp size={18} />}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

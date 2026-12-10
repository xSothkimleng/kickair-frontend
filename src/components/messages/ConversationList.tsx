"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Search } from "lucide-react";
import { css, cva } from "styled-system/css";
import { Avatar, Spinner } from "@/components/ds";
import type { Conversation } from "@/types/message";
import { listTime, toneChip } from "./chatKit";

const rootCss = css({ display: "flex", flexDirection: "column", w: "100%", h: "100%", minH: 0, bg: "surface" });
const headCss = css({ px: "16px", pt: "16px", pb: "12px", display: "flex", flexDirection: "column", gap: "12px" });
const titleRowCss = css({ display: "flex", alignItems: "center", gap: "8px" });
// `a { color: inherit }` in globals.css beats Panda colours, so the icon carries it.
const backCss = css({ w: "36px", h: "36px", ml: "-8px", display: "inline-flex", alignItems: "center", justifyContent: "center", borderRadius: "pill", _hover: { bg: "canvas" }, "& svg": { color: "ink" } });
const titleCss = css({ textStyle: "title", fontWeight: 600, color: "ink" });
const searchWrapCss = css({ position: "relative" });
const searchIconCss = css({ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", color: "ink3", pointerEvents: "none" });
const searchCss = css({ w: "100%", h: "40px", boxSizing: "border-box", border: "none", borderRadius: "input", bg: "canvas", pl: "36px", pr: "12px", textStyle: "inputSm", color: "ink", outline: "none", _focus: { boxShadow: "focusRing" }, _placeholder: { color: "ink3" } });
const tabsCss = css({ display: "flex", flexWrap: "wrap", gap: "6px" });
const tabCss = cva({
  base: { h: "34px", px: "10px", border: "none", borderRadius: "pill", textStyle: "ui", fontWeight: 500, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "4px" },
  variants: { on: { true: { bg: "ink", color: "white" }, false: { bg: "fill", color: "ink2", _hover: { bg: "hairlineStrong" } } } },
});
const tabCountCss = css({ opacity: 0.7 });
const listCss = css({ flex: 1, minH: 0, overflowY: "auto", borderTopWidth: "1px", borderTopStyle: "solid", borderTopColor: "hairline" });
const rowCss = cva({
  base: {
    w: "100%", display: "flex", gap: "12px", alignItems: "flex-start", px: "16px", py: "12px", border: "none",
    borderBottomWidth: "1px", borderBottomStyle: "solid", borderBottomColor: "hairline", textAlign: "left", cursor: "pointer",
    boxSizing: "border-box", color: "ink", transition: "background-color .15s",
  },
  variants: { selected: { true: { bg: "rgba(0, 113, 227, 0.06)" }, false: { bg: "surface", _hover: { bg: "surface2" } } } },
});
const rowMainCss = css({ flex: 1, minW: 0, display: "flex", flexDirection: "column", gap: "2px" });
const lineCss = css({ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "8px" });
const nameCss = cva({
  base: { textStyle: "body", color: "ink", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  variants: { unread: { true: { fontWeight: 700 }, false: { fontWeight: 600 } } },
});
const timeCss = css({ textStyle: "meta", color: "ink2", whiteSpace: "nowrap" });
const aboutCss = css({ textStyle: "meta", color: "ink2", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" });
const previewCss = cva({
  base: { textStyle: "ui", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  variants: { unread: { true: { color: "ink", fontWeight: 500 }, false: { color: "ink2", fontWeight: 400 } } },
});
const footCss = css({ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", mt: "4px", minH: "20px" });
const unreadCss = css({ ml: "auto", minW: "20px", h: "20px", px: "6px", boxSizing: "border-box", borderRadius: "pill", bg: "accent", color: "white", textStyle: "micro", fontWeight: 600, display: "inline-flex", alignItems: "center", justifyContent: "center" });
const stateCss = css({ px: "16px", py: "28px", textStyle: "ui", color: "ink2", textAlign: "center" });
const loadingCss = css({ display: "flex", justifyContent: "center", py: "32px", color: "accent" });

type Tab = "all" | "unread" | "deals" | "orders";
const TABS: { key: Tab; label: string }[] = [
  { key: "all", label: "All" },
  { key: "unread", label: "Unread" },
  { key: "deals", label: "Deals" },
  { key: "orders", label: "Orders" },
];

const inTab = (c: Conversation, tab: Tab) => {
  if (tab === "unread") return c.unread_count > 0;
  if (tab === "deals") return c.summary?.tag?.kind === "deal";
  if (tab === "orders") return c.summary?.tag?.kind === "order";
  return true;
};

function previewOf(c: Conversation, viewerUserId?: number): string {
  const m = c.latest_message;
  if (!m) return "No messages yet";
  const mine = viewerUserId !== undefined && m.sender_id === viewerUserId;
  const text = m.type === "file" ? (m.body?.trim() ? m.body : "Sent a file") : m.body;
  return `${mine ? "You: " : ""}${text}`;
}

interface ConversationListProps {
  conversations: Conversation[];
  selectedId: number | null;
  onSelect: (conversation: Conversation) => void;
  loading: boolean;
  viewerUserId?: number;
  backHref: string;
}

/** Left column: search, filters by where each chat stands, and one row per person. */
export default function ConversationList({ conversations, selectedId, onSelect, loading, viewerUserId, backHref }: ConversationListProps) {
  const [tab, setTab] = useState<Tab>("all");
  const [query, setQuery] = useState("");

  const q = query.trim().toLowerCase();
  const shown = conversations
    .filter((c) => inTab(c, tab))
    .filter((c) => !q || `${c.other_participant?.name ?? ""} ${c.summary?.about ?? ""}`.toLowerCase().includes(q));

  return (
    <div className={rootCss}>
      <div className={headCss}>
        <div className={titleRowCss}>
          <Link href={backHref} aria-label="Back to dashboard" className={backCss}><ArrowLeft size={20} /></Link>
          <h1 className={titleCss}>Messages</h1>
        </div>
        <div className={searchWrapCss}>
          <Search size={16} className={searchIconCss} aria-hidden />
          <input type="search" aria-label="Search chats" placeholder="Search people or services" value={query} onChange={(e) => setQuery(e.target.value)} className={searchCss} />
        </div>
        <div className={tabsCss} role="group" aria-label="Filter chats">
          {TABS.map((t) => (
            <button key={t.key} type="button" aria-pressed={tab === t.key} onClick={() => setTab(t.key)} className={tabCss({ on: tab === t.key })}>
              {t.label} <span className={tabCountCss}>{conversations.filter((c) => inTab(c, t.key)).length}</span>
            </button>
          ))}
        </div>
      </div>
      <div className={listCss}>
        {loading && conversations.length === 0 ? (
          <div className={loadingCss}><Spinner size={24} /></div>
        ) : shown.length === 0 ? (
          <p className={stateCss}>{conversations.length === 0 ? "No conversations yet." : "No chats here."}</p>
        ) : (
          shown.map((c) => {
            const unread = c.unread_count > 0;
            const tag = c.summary?.tag;
            const time = c.latest_message?.created_at ?? c.created_at;
            return (
              <button key={c.id} type="button" onClick={() => onSelect(c)} aria-current={c.id === selectedId} className={rowCss({ selected: c.id === selectedId })}>
                <Avatar src={c.other_participant?.avatar_url || undefined} name={c.other_participant?.name ?? "?"} px={40} />
                <span className={rowMainCss}>
                  <span className={lineCss}>
                    <span className={nameCss({ unread })}>{c.other_participant?.name ?? "Deleted user"}</span>
                    <span className={timeCss}>{listTime(time)}</span>
                  </span>
                  {c.summary?.about && <span className={aboutCss}>{c.summary.about}</span>}
                  <span className={previewCss({ unread })}>{previewOf(c, viewerUserId)}</span>
                  {(tag || unread) && (
                    <span className={footCss}>
                      {tag && <span className={toneChip({ tone: tag.tone, size: "sm" })}>{tag.label}</span>}
                      {unread && <span className={unreadCss} aria-label={`${c.unread_count} unread`}>{c.unread_count}</span>}
                    </span>
                  )}
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

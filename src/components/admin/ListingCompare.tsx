"use client";

import { useState } from "react";
import { css, cx } from "styled-system/css";
import { ArrowRight, Paperclip } from "lucide-react";
import { Btn, Modal, Pill, stack, text } from "./ui";
import { money, shortDate } from "./format";
import type { Listing } from "./ListingsPage";

type Pkg = NonNullable<Listing["packages"]>[number];

/** One compared field: a label, whether it changed, and how to show each side. */
interface CompareRow { key: string; label: string; changed: boolean; before: React.ReactNode; after: React.ReactNode }

const norm = (v: unknown) => JSON.stringify(v ?? null);

/** Rich text to plain text that keeps its paragraph and list breaks. */
function plain(html: string | null | undefined): string {
  return (html ?? "")
    .replace(/<\s*(br|\/p|\/li|\/h\d|\/div)\s*\/?>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

type Part = { text: string; kind: "same" | "gone" | "new" };

/** Word-level difference of two texts (longest common subsequence), for highlighting. */
function diffWords(a: string, b: string): { before: Part[]; after: Part[] } {
  const ta = a.split(/(\s+)/).filter(Boolean);
  const tb = b.split(/(\s+)/).filter(Boolean);
  // Very long texts: skip the word match and mark everything, which stays readable.
  if (ta.length * tb.length > 400_000) return { before: [{ text: a, kind: "gone" }], after: [{ text: b, kind: "new" }] };
  const dp: number[][] = Array.from({ length: ta.length + 1 }, () => new Array<number>(tb.length + 1).fill(0));
  for (let i = ta.length - 1; i >= 0; i--) for (let j = tb.length - 1; j >= 0; j--) dp[i][j] = ta[i] === tb[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const before: Part[] = [], after: Part[] = [];
  const push = (list: Part[], t: string, kind: Part["kind"]) => {
    const last = list[list.length - 1];
    if (last && last.kind === kind) last.text += t;
    else list.push({ text: t, kind });
  };
  // A lone space between two changed runs joins them, so a changed phrase reads as one highlight.
  const join = (list: Part[]): Part[] => {
    const out: Part[] = [];
    for (let k = 0; k < list.length; k++) {
      const p = list[k], prev = out[out.length - 1], next = list[k + 1];
      if (p.kind === "same" && /^\s+$/.test(p.text) && prev && next && prev.kind !== "same" && prev.kind === next.kind) { prev.text += p.text + next.text; k++; continue; }
      if (prev && prev.kind === p.kind) prev.text += p.text; else out.push({ ...p });
    }
    return out;
  };
  let i = 0, j = 0;
  while (i < ta.length && j < tb.length) {
    if (ta[i] === tb[j]) { push(before, ta[i], "same"); push(after, tb[j], "same"); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { push(before, ta[i], "gone"); i++; }
    else { push(after, tb[j], "new"); j++; }
  }
  while (i < ta.length) push(before, ta[i++], "gone");
  while (j < tb.length) push(after, tb[j++], "new");
  return { before: join(before), after: join(after) };
}

const goneCss = css({ bg: "var(--td-red-soft)", color: "var(--td-red)", textDecoration: "line-through", textDecorationThickness: "1px", borderRadius: "3px", px: "1px" });
const newCss = css({ bg: "var(--td-green-soft)", color: "var(--td-green)", fontWeight: 500, borderRadius: "3px", px: "1px" });
const proseCss = css({ textStyle: "ui", color: "var(--td-ink)", whiteSpace: "pre-wrap", wordBreak: "break-word" });
const emptyCss = text({ size: "meta", tone: 3 });

function Parts({ parts }: { parts: Part[] }) {
  return <p className={proseCss}>{parts.map((p, i) => <span key={i} className={p.kind === "gone" ? goneCss : p.kind === "new" ? newCss : undefined}>{p.text}</span>)}</p>;
}

/** Both sides of a text field, with changed words marked when the field changed. */
function textPair(a: string | null | undefined, b: string | null | undefined, empty = "None"): { before: React.ReactNode; after: React.ReactNode; changed: boolean } {
  const x = (a ?? "").trim(), y = (b ?? "").trim();
  const changed = x !== y;
  if (!x && !y) return { changed, before: <p className={emptyCss}>{empty}</p>, after: <p className={emptyCss}>{empty}</p> };
  if (!changed) return { changed, before: <p className={proseCss}>{x}</p>, after: <p className={proseCss}>{y}</p> };
  const d = diffWords(x, y);
  return {
    changed,
    before: x ? <Parts parts={d.before} /> : <p className={emptyCss}>{empty}</p>,
    after: y ? <Parts parts={d.after} /> : <p className={emptyCss}>{empty}</p>,
  };
}

/* ---- packages: each detail on its own line, the changed ones marked ---- */
const pkgGridCss = css({ display: "grid", gridTemplateColumns: "92px 1fr", columnGap: "12px", rowGap: "6px", alignItems: "baseline" });
const pkgKeyCss = text({ size: "meta", tone: 3 });

function PackageSide({ p, other, side }: { p: Pkg | undefined; other: Pkg | undefined; side: "before" | "after" }) {
  if (!p) return <p className={emptyCss}>{side === "before" ? "This package did not exist." : "This package was removed."}</p>;
  const mark = (key: keyof Pkg) => (other && norm(p[key]) !== norm(other[key]) ? (side === "before" ? goneCss : newCss) : undefined);
  const desc = textPair(side === "before" ? p.description && plain(p.description) : other?.description && plain(other.description), side === "before" ? other?.description && plain(other.description) : p.description && plain(p.description), "No description");
  return (
    <div className={pkgGridCss}>
      <span className={pkgKeyCss}>Name</span><span className={cx(text({ weight: 600 }), css({ justifySelf: "start" }), mark("title"))}>{p.title}</span>
      <span className={pkgKeyCss}>Price</span><span className={cx(text({ weight: 600, mono: true }), css({ justifySelf: "start" }), mark("price"))}>{money(p.price)}</span>
      <span className={pkgKeyCss}>Delivery</span><span className={cx(text({}), css({ justifySelf: "start" }), mark("delivery"))}>{p.delivery}</span>
      <span className={pkgKeyCss}>Revisions</span><span className={cx(text({}), css({ justifySelf: "start" }), mark("revisions"))}>{p.revisions}</span>
      <span className={pkgKeyCss}>Details</span><div>{other ? (side === "before" ? desc.before : desc.after) : p.description ? <p className={proseCss}>{plain(p.description)}</p> : <p className={emptyCss}>No description</p>}</div>
    </div>
  );
}

/** "Price $50 → $75" style lines for what changed in a package, shown in the summary. */
function packageChanges(b: Pkg | undefined, a: Pkg | undefined): string | null {
  if (!b) return "new package";
  if (!a) return "removed";
  const out: string[] = [];
  if (b.price !== a.price) out.push(`price ${money(b.price)} → ${money(a.price)}`);
  if (b.delivery !== a.delivery) out.push(`delivery ${b.delivery} → ${a.delivery}`);
  if (b.revisions !== a.revisions) out.push(`revisions ${b.revisions} → ${a.revisions}`);
  if (b.title !== a.title) out.push("name");
  if (plain(b.description) !== plain(a.description)) out.push("details");
  return out.length ? out.join(", ") : null;
}

/* ---- photos and files ---- */
const thumbsCss = css({ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "8px" });
const thumbCss = css({
  position: "relative", aspectRatio: "4 / 3", borderRadius: "8px", overflow: "hidden", border: "1px solid var(--td-line)", bg: "var(--td-hover)", display: "flex", alignItems: "flex-end",
  "& img": { position: "absolute", inset: 0, w: "100%", h: "100%", objectFit: "cover" },
  "&[data-mark=added]": { outline: "2px solid var(--td-green)", outlineOffset: "1px" },
  "&[data-mark=removed]": { outline: "2px solid var(--td-red)", outlineOffset: "1px", "& img": { opacity: 0.45 } },
});
const thumbTagCss = css({ position: "relative", m: "6px", px: "6px", py: "1px", borderRadius: "5px", textStyle: "meta", fontWeight: 600, bg: "var(--td-surface)", color: "var(--td-ink-2)", maxW: "calc(100% - 12px)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", display: "inline-flex", alignItems: "center", gap: "4px" });

function Media({ items, other, side }: { items: Listing["media"]; other: Listing["media"]; side: "before" | "after" }) {
  if (!items.length) return <p className={emptyCss}>No photos or files.</p>;
  const otherIds = new Set(other.map((m) => m.id));
  return (
    <div className={thumbsCss}>
      {items.map((m) => {
        const mark = otherIds.has(m.id) ? undefined : side === "after" ? "added" : "removed";
        const tag = mark === "removed" ? "Removed" : mark === "added" ? "New" : m.type === "image" ? null : m.name;
        return (
          <a key={m.id} href={m.url} target="_blank" rel="noreferrer" className={thumbCss} data-mark={mark} title={m.name}>
            {m.type === "image" ? (
              // A removed photo's file is deleted; the tile then shows only its tag.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={m.url} alt={m.name} onError={(e) => { e.currentTarget.style.display = "none"; }} />
            ) : null}
            {tag ? <span className={thumbTagCss} style={mark === "added" ? { color: "var(--td-green)" } : mark === "removed" ? { color: "var(--td-red)" } : undefined}>{m.type !== "image" ? <Paperclip size={11} /> : null}{tag}</span> : null}
          </a>
        );
      })}
    </div>
  );
}

const faqText = (l: Listing) => (l.faqs ?? []).map((f) => `Q: ${f.question}\nA: ${f.answer}`).join("\n\n");
const customText = (l: Listing) => (l.custom ? `Minimum budget ${l.custom.minBudget != null ? money(l.custom.minBudget) : "—"} · Hourly rate ${l.custom.hourlyRate != null ? money(l.custom.hourlyRate) : "—"}${l.custom.instructions ? `\n${l.custom.instructions}` : ""}` : "");

/** Every field an admin reviews, old against new. `note` sums up a change in a few words. */
export function compareListings(before: Listing, after: Listing): (CompareRow & { note?: string })[] {
  const rows: (CompareRow & { note?: string })[] = [];
  const add = (key: string, label: string, pair: { before: React.ReactNode; after: React.ReactNode; changed: boolean }, note?: string) => rows.push({ key, label, ...pair, note });

  add("title", "Title", textPair(before.title, after.title));
  add("category", "Category", textPair(before.category, after.category, "No category"));

  const ids = [...new Set([...(before.packages ?? []), ...(after.packages ?? [])].map((p) => p.id))];
  for (const id of ids) {
    const b = before.packages?.find((p) => p.id === id);
    const a = after.packages?.find((p) => p.id === id);
    const changed = !b || !a || norm({ ...b, description: plain(b.description) }) !== norm({ ...a, description: plain(a.description) });
    add(`pkg-${id}`, `${(a ?? b)!.title} package`, { changed, before: <PackageSide p={b} other={a} side="before" />, after: <PackageSide p={a} other={b} side="after" /> }, changed ? packageChanges(b, a) ?? undefined : undefined);
  }

  add("description", "Description", textPair(plain(before.description), plain(after.description), "No description"));

  const mediaB = before.media.map((m) => m.id), mediaA = after.media.map((m) => m.id);
  const addedCount = mediaA.filter((x) => !mediaB.includes(x)).length, removedCount = mediaB.filter((x) => !mediaA.includes(x)).length;
  const mediaChanged = addedCount > 0 || removedCount > 0 || before.cover !== after.cover;
  add("media", "Photos and files", { changed: mediaChanged, before: <Media items={before.media} other={after.media} side="before" />, after: <Media items={after.media} other={before.media} side="after" /> },
    mediaChanged ? [addedCount ? `${addedCount} added` : "", removedCount ? `${removedCount} removed` : "", !addedCount && !removedCount ? "new cover" : ""].filter(Boolean).join(", ") : undefined);

  add("faqs", "FAQs", textPair(faqText(before), faqText(after), "No FAQs"));
  add("tags", "Search tags", textPair((before.tags ?? []).join(", "), (after.tags ?? []).join(", ")));
  add("custom", "Custom orders", textPair(customText(before), customText(after), "Off"));
  add("location", "Location", textPair(before.location, after.location));
  return rows;
}

/* ---- the pop-up ---- */
const colHeadCss = css({ display: { base: "none", md: "grid" }, gridTemplateColumns: "1fr 1fr", gap: "12px", position: "sticky", top: "-1px", zIndex: 2, bg: "var(--td-surface)", pt: "2px", pb: "10px" });
const headChipCss = css({ display: "flex", alignItems: "center", gap: "8px", px: "12px", py: "8px", borderRadius: "8px", textStyle: "meta", fontWeight: 600, "&[data-side=before]": { bg: "var(--td-surface-2)", color: "var(--td-ink-2)", border: "1px solid var(--td-line)" }, "&[data-side=after]": { bg: "var(--td-blue-soft)", color: "var(--td-blue)" } });
const sectionCss = css({ borderRadius: "12px", border: "1px solid var(--td-line)", overflow: "hidden", "&[data-changed=true]": { borderColor: "var(--td-line-2)", boxShadow: "inset 3px 0 0 var(--td-amber)" } });
const sectionHeadCss = css({ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", px: "14px", py: "10px", bg: "var(--td-surface-2)", borderBottom: "1px solid var(--td-line)" });
const pairCss = css({ display: "grid", gridTemplateColumns: { base: "1fr", md: "1fr 1fr" } });
const cellCss = css({ minW: 0, p: "14px", "&:first-child": { bg: "var(--td-surface-2)", borderRight: { base: "none", md: "1px solid var(--td-line)" }, borderBottom: { base: "1px solid var(--td-line)", md: "none" } } });
const sideTagCss = css({ display: { base: "block", md: "none" }, mb: "6px" });
const legendCss = css({ display: "flex", gap: "14px", flexWrap: "wrap", alignItems: "center" });

/** Old and new listing side by side; changed parts first with the changed words marked, the rest folded away. */
export function ListingCompareModal({ open, onClose, before, after, approvedAt }: { open: boolean; onClose: () => void; before: Listing; after: Listing; approvedAt: string | null }) {
  const [showSame, setShowSame] = useState(false);
  const rows = compareListings(before, after);
  const changed = rows.filter((r) => r.changed);
  const same = rows.filter((r) => !r.changed);
  const shown = showSame ? [...changed, ...same] : changed;
  const close = () => { setShowSame(false); onClose(); };

  return (
    <Modal open={open} onClose={close} size="xl" overDrawer title="What changed since the last approval"
      description={changed.length ? `${changed.length} of ${rows.length} parts changed${approvedAt ? ` since it was approved on ${shortDate(approvedAt)}` : ""}.` : "Nothing you can see here changed."}
      footer={<>{same.length ? <Btn variant="ghost" onClick={() => setShowSame(!showSame)}>{showSame ? "Hide unchanged parts" : `Show unchanged parts (${same.length})`}</Btn> : null}<Btn onClick={close}>Close</Btn></>}>
      <div className={stack({ gap: 4 })}>
        <div className={legendCss}>
          <span className={text({ size: "meta", tone: 2 })}><span className={goneCss}>struck out</span> = removed</span>
          <span className={text({ size: "meta", tone: 2 })}><span className={newCss}>green</span> = added</span>
        </div>
        <div className={colHeadCss}>
          <div className={headChipCss} data-side="before">Before · approved{approvedAt ? ` ${shortDate(approvedAt)}` : ""}</div>
          <div className={headChipCss} data-side="after"><ArrowRight size={14} /> After · waiting for your review</div>
        </div>
        {shown.length === 0 ? <p className={emptyCss}>The freelancer saved the listing without changing anything you can see here.</p> : null}
        {shown.map((r) => (
          <section key={r.key} className={sectionCss} data-changed={r.changed}>
            <div className={sectionHeadCss}>
              <p className={text({ weight: 600 })}>{r.label}</p>
              {r.changed ? <Pill tone="amber">Changed</Pill> : <Pill outline>Same</Pill>}
              {r.note ? <span className={text({ size: "meta", tone: 2 })}>{r.note}</span> : null}
            </div>
            <div className={pairCss}>
              <div className={cellCss}><p className={cx(sideTagCss, text({ size: "meta", weight: 600, tone: 3 }))}>Before</p>{r.before}</div>
              <div className={cellCss}><p className={cx(sideTagCss, text({ size: "meta", weight: 600, tone: 3 }))}>After</p>{r.after}</div>
            </div>
          </section>
        ))}
      </div>
    </Modal>
  );
}

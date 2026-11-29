"use client";

import { useState } from "react";
import { AlarmClock, CalendarClock, Clock as ClockIcon, Hourglass } from "lucide-react";
import { css } from "styled-system/css";
import { Spinner } from "@/components/ds";
import { BareModal } from "@/components/ds/BareModal";
import { DatePicker } from "@/components/ui/inputs";
import { api } from "@/lib/api";
import { Order } from "@/types/order";
import {
  bannerCss, bannerGlyphCss, cardCss, dlgBodyCss, dlgFootCss, dlgHeadCss, dlgInlineAlertCss, dlgSubCss, dlgTitleCss,
  fieldLabelCss, pageBtn, PageTextArea, statusNoteCss,
} from "@/components/dashboard/orderPageKit";

// Delivery deadlines on the order page, the same piece for both sides (X5):
// - while the work is in progress and not yet delivered: the deadline, "Ask for more time"
//   (freelancer) and the answer to a pending request (client);
// - once the deadline passed with no delivery (status `late`): the client cancels for a full
//   refund or sets a new deadline; the freelancer can still ask for more time.

const MAX_DAYS = 60; // matches kickair.orders.max_extension_days

const rowCss = css({ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap" });
const btnRowCss = css({ display: "flex", gap: "10px", flexWrap: "wrap", justifyContent: "flex-end" });
const stackCss = css({ display: "flex", flexDirection: "column", gap: "12px" });
const dueTextCss = css({ textStyle: "ui", color: "#334155", "& b": { fontWeight: 600 } });
const dueSoonCss = css({ color: "#C2410C" });
const reasonCss = css({ mt: "6px", p: "10px 12px", bg: "rgba(255,255,255,0.7)", borderRadius: "8px", color: "#334155", fontWeight: 400, whiteSpace: "pre-wrap" });
const bannerTextCss = css({ flex: 1, minW: 0 });

function fmt(iso: string): string {
  return new Date(iso).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

/** "in 2 days", "in 5 hours", "2 days ago". */
function relative(iso: string): string {
  const ms = new Date(iso).getTime() - Date.now();
  const hours = Math.round(Math.abs(ms) / 3_600_000);
  const text = hours >= 48 ? `${Math.round(hours / 24)} days` : hours >= 1 ? `${hours} hour${hours === 1 ? "" : "s"}` : "less than an hour";
  return ms >= 0 ? `in ${text}` : `${text} ago`;
}

/** The picked calendar day, at the end of that day (the deadline is "by the end of"). */
function endOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 0);
}

function errorText(e: unknown, fallback: string): string {
  return e instanceof Error && e.message ? e.message : fallback;
}

export default function OrderDeadlinePanel({ order, viewer, onChanged }: { order: Order; viewer: "client" | "freelancer"; onChanged: () => void | Promise<void> }) {
  const [askOpen, setAskOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [date, setDate] = useState<Date | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const late = order.status === "late";
  const inProgress = order.status === "active" && !order.delivered_at;
  if (!late && !inProgress) return null;

  const request = order.extension_request ?? null;
  const due = order.due_date ?? null;
  const dueSoon = !!due && new Date(due).getTime() - Date.now() < 24 * 3_600_000;

  const today = new Date();
  const minDate = due && new Date(due) > today ? new Date(due) : today;
  const maxDate = new Date(today.getTime() + MAX_DAYS * 86_400_000);

  const run = async (fn: () => Promise<unknown>, fallback: string, close: () => void) => {
    setBusy(true); setError(null);
    try { await fn(); close(); setDate(null); setReason(""); await onChanged(); }
    catch (e) { setError(errorText(e, fallback)); }
    finally { setBusy(false); }
  };

  const openDialog = (open: (v: boolean) => void) => { setError(null); setDate(null); setReason(""); open(true); };

  const askButton = viewer === "freelancer" && !request && (
    <button type="button" onClick={() => openDialog(setAskOpen)} className={pageBtn({ look: "outline" })}>Ask for more time</button>
  );

  return (
    <>
      <div className={`${cardCss} ${stackCss}`}>
        {/* The deadline itself (in progress) */}
        {inProgress && due && (
          <div className={rowCss}>
            <p className={`${dueTextCss} ${dueSoon ? dueSoonCss : ""}`}>
              <b>Deadline:</b> {fmt(due)} ({relative(due)})
            </p>
            {askButton}
          </div>
        )}

        {/* Late: the deadline passed with no delivery */}
        {late && (
          <div className={bannerCss({ tone: "warning" })}>
            <span className={bannerGlyphCss}><AlarmClock size={16} /></span>
            <div className={bannerTextCss}>
              {viewer === "client"
                ? <>The deadline{due ? ` (${fmt(due)})` : ""} passed without a delivery, so the order is paused. You can cancel it and get the full amount back, or give the freelancer a new deadline.</>
                : <>The deadline{due ? ` (${fmt(due)})` : ""} passed without a delivery, so the order is paused. The client will cancel it or set a new deadline. You can message them or ask for more time.</>}
            </div>
          </div>
        )}
        {late && viewer === "client" && (
          <div className={btnRowCss}>
            <button type="button" onClick={() => openDialog(setCancelOpen)} className={pageBtn({ look: "danger" })}>Cancel and get a full refund</button>
            <button type="button" onClick={() => openDialog(setResetOpen)} className={pageBtn({ look: "primary" })}>Set a new deadline</button>
          </div>
        )}
        {late && askButton && <div className={btnRowCss}>{askButton}</div>}

        {/* A pending request for more time */}
        {request && viewer === "client" && (
          <div className={bannerCss({ tone: "warning" })}>
            <span className={bannerGlyphCss}><Hourglass size={16} /></span>
            <div className={bannerTextCss}>
              The freelancer asks to move the deadline to <b>{fmt(request.until)}</b>.
              {request.reason && <div className={reasonCss}>{request.reason}</div>}
            </div>
          </div>
        )}
        {request && viewer === "client" && (
          <div className={btnRowCss}>
            <button type="button" disabled={busy} onClick={() => run(() => api.declineOrderExtension(order.id), "Could not decline the request.", () => {})} className={pageBtn({ look: "outline" })}>Decline</button>
            <button type="button" disabled={busy} onClick={() => run(() => api.acceptOrderExtension(order.id), "Could not accept the request.", () => {})} className={pageBtn({ look: "primary" })}>
              {busy ? <Spinner size={14} /> : "Accept new deadline"}
            </button>
          </div>
        )}
        {request && viewer === "freelancer" && (
          <div className={statusNoteCss}>
            <ClockIcon size={16} />
            <p>You asked to move the deadline to {fmt(request.until)}. Waiting for the client to answer.</p>
          </div>
        )}
        {error && !askOpen && !resetOpen && !cancelOpen && <div className={dlgInlineAlertCss}>{error}</div>}
      </div>

      {/* Freelancer: ask for more time */}
      <BareModal open={askOpen} onOpenChange={(o) => { if (!o) setAskOpen(false); }} maxW="444px">
        <div className={dlgHeadCss}>
          <p className={dlgTitleCss}>Ask for more time</p>
          <p className={dlgSubCss}>The client accepts or declines. Until then the current deadline stays.</p>
        </div>
        <div className={dlgBodyCss}>
          <div className={stackCss}>
            <DatePicker label="New deadline (end of that day)" value={date} onChange={setDate} minDate={minDate} maxDate={maxDate} />
            <div>
              <p className={fieldLabelCss}>Why do you need more time?</p>
              <PageTextArea minRows={3} placeholder="Explain it to the client" value={reason} onChange={setReason} />
            </div>
            {error && <div className={dlgInlineAlertCss}>{error}</div>}
          </div>
        </div>
        <div className={dlgFootCss}>
          <button type="button" onClick={() => setAskOpen(false)} className={pageBtn({ look: "outline" })}>Cancel</button>
          <button
            type="button"
            disabled={busy || !date || reason.trim().length < 5}
            onClick={() => date && run(() => api.requestOrderExtension(order.id, endOfDay(date).toISOString(), reason.trim()), "Could not send the request.", () => setAskOpen(false))}
            className={pageBtn({ look: "primary" })}>
            {busy ? <Spinner size={14} /> : <><CalendarClock size={16} style={{ marginRight: 8 }} />Send request</>}
          </button>
        </div>
      </BareModal>

      {/* Client: new deadline for a Late order */}
      <BareModal open={resetOpen} onOpenChange={(o) => { if (!o) setResetOpen(false); }} maxW="444px">
        <div className={dlgHeadCss}>
          <p className={dlgTitleCss}>Set a new deadline</p>
          <p className={dlgSubCss}>The order goes back in progress and the freelancer can deliver until the end of the day you choose.</p>
        </div>
        <div className={dlgBodyCss}>
          <div className={stackCss}>
            <DatePicker label="New deadline" value={date} onChange={setDate} minDate={today} maxDate={maxDate} />
            {error && <div className={dlgInlineAlertCss}>{error}</div>}
          </div>
        </div>
        <div className={dlgFootCss}>
          <button type="button" onClick={() => setResetOpen(false)} className={pageBtn({ look: "outline" })}>Cancel</button>
          <button
            type="button"
            disabled={busy || !date}
            onClick={() => date && run(() => api.setOrderDeadline(order.id, endOfDay(date).toISOString()), "Could not set the new deadline.", () => setResetOpen(false))}
            className={pageBtn({ look: "primary" })}>
            {busy ? <Spinner size={14} /> : "Set deadline"}
          </button>
        </div>
      </BareModal>

      {/* Client: cancel a Late order */}
      <BareModal open={cancelOpen} onOpenChange={(o) => { if (!o) setCancelOpen(false); }} maxW="444px">
        <div className={dlgHeadCss}>
          <p className={dlgTitleCss}>Cancel this order?</p>
          <p className={dlgSubCss}>The work was not delivered on time. The full amount goes back to your wallet straight away, and the order closes.</p>
        </div>
        {error && <div className={dlgBodyCss}><div className={dlgInlineAlertCss}>{error}</div></div>}
        <div className={dlgFootCss}>
          <button type="button" onClick={() => setCancelOpen(false)} className={pageBtn({ look: "outline" })}>Keep the order</button>
          <button type="button" disabled={busy} onClick={() => run(() => api.cancelOrder(order.id), "Could not cancel the order.", () => setCancelOpen(false))} className={pageBtn({ look: "danger2" })}>
            {busy ? <Spinner size={14} /> : "Cancel and refund"}
          </button>
        </div>
      </BareModal>
    </>
  );
}

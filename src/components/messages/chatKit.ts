import { css, cva } from "styled-system/css";
import type { ChatTone, ConversationContext } from "@/types/message";

/**
 * Shared look of the Messages page: the tone of every status chip, the labels of
 * order statuses and order steps, and the date/time formats. To change how a tone
 * looks, edit `toneChip`; every chip and step line on the page reads from it.
 */

/** Status chip: "Your turn", "Order active", "Completed"… */
export const toneChip = cva({
  base: {
    display: "inline-flex",
    alignItems: "center",
    h: "22px",
    px: "9px",
    borderRadius: "pill",
    textStyle: "micro",
    fontWeight: 600,
    whiteSpace: "nowrap",
    flexShrink: 0,
  },
  variants: {
    tone: {
      you: { bg: "rgba(0, 113, 227, 0.10)", color: "#0058B0" },
      active: { bg: "rgba(0, 113, 227, 0.10)", color: "#0058B0" },
      wait: { bg: "fill", color: "ink2" },
      off: { bg: "fill", color: "ink2" },
      ok: { bg: "successTint", color: "successText" },
      warn: { bg: "pendingTint", color: "pendingText" },
      danger: { bg: "errorTint", color: "errorText" },
    },
    size: { sm: { h: "20px", px: "8px" }, md: {} },
  },
  defaultVariants: { tone: "wait", size: "md" },
});

/** Quiet one-line order step in the chat ("Work delivered · 09:00"). */
export const stepLine = cva({
  base: { display: "inline-flex", alignItems: "center", gap: "6px", px: "10px", py: "4px", borderRadius: "pill", textStyle: "meta", maxW: "100%" },
  variants: {
    tone: {
      you: { bg: "rgba(0, 113, 227, 0.08)", color: "#0058B0" },
      active: { bg: "rgba(0, 113, 227, 0.08)", color: "#0058B0" },
      wait: { bg: "fill", color: "ink2" },
      off: { bg: "fill", color: "ink2" },
      ok: { bg: "successTint", color: "successText" },
      warn: { bg: "pendingTint", color: "pendingText" },
      danger: { bg: "errorTint", color: "errorText" },
    },
  },
  defaultVariants: { tone: "wait" },
});

/** Small upper-case section label in the details panel. */
export const sectionLabel = css({ textStyle: "eyebrow", color: "ink3" });

export const ORDER_STATUS: Record<string, { label: string; tone: ChatTone }> = {
  pending: { label: "Waiting to start", tone: "wait" },
  active: { label: "In progress", tone: "active" },
  late: { label: "Late", tone: "warn" },
  delivered: { label: "Delivered", tone: "warn" },
  revision_requested: { label: "Revision asked", tone: "warn" },
  disputed: { label: "Dispute open", tone: "danger" },
  completed: { label: "Completed", tone: "ok" },
  cancelled: { label: "Cancelled", tone: "off" },
};

export const orderStatus = (status: string) =>
  ORDER_STATUS[status] ?? { label: status.charAt(0).toUpperCase() + status.slice(1).replace(/_/g, " "), tone: "wait" as ChatTone };

const EVENT_LABEL: Record<string, string> = {
  order_placed: "Order placed",
  order_accepted: "Order accepted",
  work_delivered: "Work delivered",
  work_resubmitted: "Work resubmitted",
  revision_requested: "Revision requested",
  order_completed: "Order completed",
  order_cancelled: "Order cancelled",
  dispute_opened: "Dispute opened",
  dispute_resolved: "Dispute resolved",
  evidence_submitted: "Evidence submitted",
  dispute_feedback: "Admin feedback, order continues",
  custom_order_accepted: "Custom order accepted",
  order_late: "Deadline passed",
  extension_requested: "More time requested",
  extension_accepted: "New deadline accepted",
  extension_declined: "More time declined",
  deadline_reset: "New deadline set",
  review_automatic: "Automatic 5-star rating",
  milestone_funded: "Milestone funded",
  milestone_submitted: "Milestone submitted",
  milestone_revision: "Milestone revision requested",
  milestone_released: "Milestone paid out",
};

/** A step with no label yet reads as words ("some_step" → "Some step"), never as code. */
export function eventLabel(type: string): string {
  const words = type.replace(/_/g, " ");
  return EVENT_LABEL[type] ?? words.charAt(0).toUpperCase() + words.slice(1);
}

const EVENT_TONE: Record<string, ChatTone> = {
  order_accepted: "ok",
  order_completed: "ok",
  dispute_resolved: "ok",
  extension_accepted: "ok",
  review_automatic: "ok",
  milestone_released: "ok",
  work_delivered: "active",
  work_resubmitted: "active",
  milestone_submitted: "active",
  revision_requested: "warn",
  order_late: "warn",
  extension_requested: "warn",
  milestone_revision: "warn",
  dispute_opened: "danger",
  order_cancelled: "off",
};

export const eventTone = (type: string): ChatTone => EVENT_TONE[type] ?? "wait";

/** Steps the chat leaves out because the order card already says it. */
export const HIDDEN_EVENTS = new Set(["order_placed", "custom_order_accepted"]);

export function clockTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function dayLabel(iso: string): string {
  const date = new Date(iso);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  const sameYear = date.getFullYear() === today.getFullYear();
  return date.toLocaleDateString("en-US", sameYear ? { month: "short", day: "numeric" } : { month: "short", day: "numeric", year: "numeric" });
}

/** List time: "09:12" today, "Yesterday", then "Dec 2". */
export function listTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const label = dayLabel(iso);
  return label === "Today" ? clockTime(iso) : label;
}

export function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export const firstNameOf = (name?: string | null) => (name ?? "").trim().split(" ")[0] || "them";

export const orderRoute = (orderId: number, viewerRole: "client" | "freelancer") =>
  viewerRole === "freelancer" ? `/dashboard/freelancer/orders/${orderId}` : `/dashboard/orders/${orderId}`;

/**
 * What the other person is to the viewer in this chat, read from how the two actually
 * trade (each order and custom order says the viewer's side); people with no history
 * yet fall back to their account type. Null when it says nothing useful.
 */
export function otherRoleWord(context: ConversationContext): string | null {
  const sides = new Set<string>([...context.orders.map((o) => o.viewer_role), ...context.deals.map((d) => d.viewer_role ?? "")].filter(Boolean));
  if (sides.size === 2) return "Client and freelancer";
  if (sides.has("client")) return "Freelancer";
  if (sides.has("freelancer")) return "Client";
  const { is_freelancer: seller, is_client: buyer } = context.other;
  if (seller && !buyer) return "Freelancer";
  if (buyer && !seller) return "Client";
  return null;
}

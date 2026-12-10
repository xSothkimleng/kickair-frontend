import type { ConversationContextOrder, ConversationOrderEvent, Message } from "@/types/message";
import type { CustomOrder } from "@/types/customOrder";
import { HIDDEN_EVENTS, dayLabel } from "./chatKit";

/**
 * One chat, in time order: messages, one card per order, the order's later steps
 * as quiet lines, and every custom-order round (request, offers, counter-offers).
 * Only the newest round of an open custom order is "live" (it carries the
 * buttons); older rounds render as one compact line.
 */
export type TimelineItem =
  | { kind: "date"; key: string; label: string }
  | { kind: "message"; key: string; at: number; message: Message; showHead: boolean }
  | { kind: "event"; key: string; at: number; event: ConversationOrderEvent }
  | { kind: "order"; key: string; at: number; order: ConversationContextOrder }
  | { kind: "request"; key: string; at: number; deal: CustomOrder; live: boolean }
  | { kind: "round"; key: string; at: number; deal: CustomOrder; index: number; live: boolean }
  | { kind: "dealEnd"; key: string; at: number; deal: CustomOrder };

type Entry = Exclude<TimelineItem, { kind: "date" }>;

/** Ties at the same instant read request → rounds → end → order → step → message. */
const ORDER_OF: Record<Entry["kind"], number> = { request: 0, round: 1, dealEnd: 2, order: 3, event: 4, message: 5 };

const ms = (iso: string | null | undefined) => (iso ? new Date(iso).getTime() : 0);

/** A client request opens the deal unless the freelancer started it with an offer. */
export const startsWithRequest = (deal: CustomOrder) => !deal.is_direct;

export function buildTimeline(
  messages: Message[],
  events: ConversationOrderEvent[],
  orders: ConversationContextOrder[],
  deals: CustomOrder[],
): TimelineItem[] {
  const entries: Entry[] = [];

  messages.forEach((message) => entries.push({ kind: "message", key: `m-${message.id}`, at: ms(message.created_at), message, showHead: true }));
  events
    .filter((event) => !HIDDEN_EVENTS.has(event.event_type))
    .forEach((event) => entries.push({ kind: "event", key: `e-${event.id}`, at: ms(event.created_at), event }));
  orders.forEach((order) => entries.push({ kind: "order", key: `o-${order.id}`, at: ms(order.created_at), order }));

  deals.forEach((deal) => {
    const rounds = deal.offers ?? [];
    if (startsWithRequest(deal)) {
      entries.push({ kind: "request", key: `r-${deal.id}`, at: ms(deal.created_at), deal, live: deal.status === "pending" });
    }
    rounds.forEach((round, index) =>
      entries.push({
        kind: "round",
        key: `d-${deal.id}-${round.id}`,
        at: ms(round.created_at),
        deal,
        index,
        live: deal.status === "offered" && index === rounds.length - 1,
      }),
    );
    if (deal.status === "declined" || deal.status === "withdrawn" || deal.status === "expired") {
      const last = rounds.length ? ms(rounds[rounds.length - 1].created_at) : ms(deal.created_at);
      entries.push({ kind: "dealEnd", key: `x-${deal.id}`, at: last + 1, deal });
    }
  });

  entries.sort((a, b) => a.at - b.at || ORDER_OF[a.kind] - ORDER_OF[b.kind]);

  const out: TimelineItem[] = [];
  let lastDay = "";
  let prev: Entry | null = null;
  entries.forEach((entry) => {
    const day = dayLabel(new Date(entry.at).toISOString());
    if (day !== lastDay) {
      out.push({ kind: "date", key: `day-${entry.at}-${day}`, label: day });
      lastDay = day;
      prev = null;
    }
    if (entry.kind === "message") {
      const before = prev as Entry | null;
      const sameSender = before?.kind === "message" && before.message.sender_id === entry.message.sender_id;
      const close = before ? entry.at - before.at < 10 * 60 * 1000 : false;
      entry.showHead = !(sameSender && close);
    }
    out.push(entry);
    prev = entry;
  });
  return out;
}

/** The custom order still being negotiated, if any: the newest pending or offered one. */
export function openDeal(deals: CustomOrder[]): CustomOrder | null {
  for (let i = deals.length - 1; i >= 0; i--) {
    if (deals[i].status === "pending" || deals[i].status === "offered") return deals[i];
  }
  return null;
}

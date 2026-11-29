"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { css, cx } from "styled-system/css";
import { MessageCircle, BellRing, XCircle, Handshake, Check } from "lucide-react";
import { Spinner, toast } from "@/components/ds";
import { api } from "@/lib/api";
import { qk } from "@/lib/queryKeys";
import { Order, OrderStatus } from "@/types/order";
import { CustomOrder } from "@/types/customOrder";
import { DatePicker } from "@/components/ui/inputs";
import { useMyCustomOrders, useCoInvalidate } from "@/components/customOrders/hooks";
import { initials } from "@/components/customOrders/kit";
import {
  ListAvatar, alertIconCss, alertInfoCss, alertMsgCss, avatarStackCss, blueDotCss, byline,
  cardBody, cardCss, centerBox, chipNeutral, clearBtnCss, colCss, dateFieldCss, dateRowCss,
  emptyTextCss, errorTextCss, filterBtn, filterNew, filterRowCss, gridCellCss, gridCss, h5Css,
  headRowCss, headWrapCss, listBtn, listCss, metaMonoCss, metaMutedCss, metaRowCss, priceCss,
  rightColCss, startIconCss, statusChipCss, subCss, titleCss, titleRowCss,
} from "@/components/dashboard/orderListKit";
import { deliveryText, formatAmount, formatUsd, cancelledByText } from "@/lib/format";
import { isOfferExpired } from "@/components/customOrders/offerRounds";

// "Cancelled by you / the client / the freelancer" under the Cancelled chip.
// Four answer buttons on an offer card: two per row on a phone, one row from `md` up.
const answerCellCss = css({ gridColumn: { base: "span 6", md: "span 3" } });
const cancelledByCss = css({ display: "block", mt: "4px", textStyle: "micro", color: "ink3", textAlign: "right" });
const toYmd = (d: Date | null) => (d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}` : "");

const isNewOffer = (r: CustomOrder) => r.status === "offered" && !r.client_read_at;

/** Orders and negotiation-phase custom requests/offers interleave in one list. */
type Row = { kind: "order"; at: string; order: Order } | { kind: "request"; at: string; request: CustomOrder };

// The filter chips, in order, with the words they show (the raw status reads "revision_requested").
const FILTERS = ["all", "requests", "pending", "active", "late", "delivered", "revision_requested", "disputed", "completed", "cancelled"] as const;
const FILTER_LABELS: Record<(typeof FILTERS)[number], string> = {
  all: "All",
  requests: "Requests",
  pending: "Pending",
  active: "Active",
  late: "Late",
  delivered: "Delivered",
  revision_requested: "Revision",
  disputed: "Disputed",
  completed: "Completed",
  cancelled: "Cancelled",
};

export default function OrdersContent() {
  const router = useRouter();
  const coInvalidate = useCoInvalidate();
  const [activeFilter, setActiveFilter] = useState<"all" | "requests" | OrderStatus>("all");
  const [requestActionLoading, setRequestActionLoading] = useState<number | null>(null);
  const [fromDate, setFromDate] = useState<Date | null>(null);
  const [toDate, setToDate] = useState<Date | null>(null);

  const { data: orders = [], isLoading: ordersLoading, error: queryError } = useQuery({
    queryKey: qk.orders.list("client", { from: toYmd(fromDate), to: toYmd(toDate) }),
    queryFn: async () => {
      const params = new URLSearchParams();
      if (fromDate) params.set("from", toYmd(fromDate));
      if (toDate) params.set("to", toYmd(toDate));
      const qs = params.toString();
      return api.getAllPages<Order>(`/api/my-orders${qs ? `?${qs}` : ""}`);
    },
  });
  const { data: allRequests = [], isLoading: requestsLoading } = useMyCustomOrders();
  const loading = ordersLoading || requestsLoading;
  const error = queryError ? (queryError instanceof Error ? queryError.message : "Failed to fetch orders") : null;

  // Accepted offers on the unified flow already live in the orders list as real
  // orders — everything else (awaiting offer / offer received / declined /
  // withdrawn / legacy milestone) rows here.
  const inDateRange = (iso: string) => {
    const t = new Date(iso);
    if (fromDate) {
      const f = new Date(fromDate);
      f.setHours(0, 0, 0, 0);
      if (t < f) return false;
    }
    if (toDate) {
      const end = new Date(toDate);
      end.setHours(23, 59, 59, 999);
      if (t > end) return false;
    }
    return true;
  };
  const requests = allRequests.filter((r: CustomOrder) => !(r.status === "accepted" && r.flow === "order") && inDateRange(r.created_at));
  const newOfferCount = requests.filter(isNewOffer).length;

  const filteredOrders = activeFilter === "requests" ? [] : orders.filter(order => {
    if (activeFilter === "all") return true;
    return order.status === activeFilter;
  });
  const filteredRequests = activeFilter === "all" || activeFilter === "requests" ? requests : [];

  const rows: Row[] = [
    ...filteredOrders.map((order): Row => ({ kind: "order", at: order.created_at, order })),
    ...filteredRequests.map((request): Row => ({ kind: "request", at: request.created_at, request })),
  ].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

  const getStatusColor = (status: OrderStatus) => {
    switch (status) {
      case "active":
        return { bgcolor: "rgba(37, 99, 235, 0.1)", color: "#1e40af" };
      case "pending":
        return { bgcolor: "rgba(234, 88, 12, 0.1)", color: "#b45309" };
      case "delivered":
        return { bgcolor: "rgba(124, 58, 237, 0.1)", color: "#6d28d9" };
      case "revision_requested":
        return { bgcolor: "rgba(234, 88, 12, 0.1)", color: "#b45309" };
      case "disputed":
        return { bgcolor: "rgba(239, 68, 68, 0.1)", color: "#b91c1c" };
      case "completed":
        return { bgcolor: "rgba(22, 163, 74, 0.1)", color: "#15803d" };
      case "cancelled":
        return { bgcolor: "rgba(239, 68, 68, 0.1)", color: "#b91c1c" };
      case "late":
        return { bgcolor: "rgba(234, 88, 12, 0.12)", color: "#c2410c" };
      default:
        return { bgcolor: "rgba(0,0,0,0.1)", color: "ink2" };
    }
  };

  const getStatusLabel = (status: OrderStatus) => {
    const labels: Record<OrderStatus, string> = {
      active: "Active",
      late: "Late",
      pending: "Pending",
      delivered: "Delivered",
      revision_requested: "Revision",
      disputed: "Disputed",
      completed: "Completed",
      cancelled: "Cancelled",
    };
    return labels[status] ?? status;
  };

  // Client-side view of a negotiation-phase custom order. Once accepted (legacy
  // milestone flow) the real state lives on the linked order, so mirror it.
  const getRequestChip = (r: CustomOrder): { label: string; bgcolor: string; color: string } => {
    switch (r.status) {
      case "pending":
        return { label: "Awaiting offer", bgcolor: "rgba(234, 88, 12, 0.1)", color: "#b45309" };
      case "offered":
        if (isOfferExpired(r)) return { label: "Offer expired", bgcolor: "rgba(0,0,0,0.06)", color: "ink2" };
        return r.awaiting === "freelancer"
          ? { label: "Counter sent", bgcolor: "rgba(0,0,0,0.06)", color: "ink2" }
          : { label: "Offer received", bgcolor: "rgba(37, 99, 235, 0.1)", color: "#1e40af" };
      case "accepted":
        if (r.order?.status === "completed") return { label: "Completed", bgcolor: "rgba(22, 163, 74, 0.1)", color: "#15803d" };
        if (r.order?.status === "cancelled") return { label: "Ended", bgcolor: "rgba(0,0,0,0.06)", color: "ink2" };
        return { label: "Active", bgcolor: "rgba(37, 99, 235, 0.1)", color: "#1e40af" };
      case "declined":
        return { label: "Declined", bgcolor: "rgba(0,0,0,0.06)", color: "ink2" };
      case "withdrawn":
        return { label: "Withdrawn", bgcolor: "rgba(0,0,0,0.06)", color: "ink2" };
      case "expired":
        return { label: "Expired", bgcolor: "rgba(0,0,0,0.06)", color: "ink2" };
      default:
        return { label: r.status, bgcolor: "rgba(0,0,0,0.06)", color: "ink2" };
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const handleViewDetails = (order: Order) => {
    router.push(`/dashboard/orders/${order.id}`);
  };

  const handleWithdrawRequest = async (requestId: number, confirmText = "Withdraw this request? This closes it and cannot be undone.") => {
    // Withdrawing (or declining an offer) closes the request for good, so it asks first.
    if (!window.confirm(confirmText)) return;
    try {
      setRequestActionLoading(requestId);
      await api.withdrawCustomOrder(requestId);
      await coInvalidate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not withdraw the request.");
    } finally {
      setRequestActionLoading(null);
    }
  };

  if (loading) {
    return (
      <div className={centerBox}>
        <Spinner size={40} style={{ color: "#1976d2" }} />
      </div>
    );
  }

  if (error) {
    return (
      <div className={centerBox}>
        <p className={errorTextCss}>{error}</p>
      </div>
    );
  }

  return (
    <div>
      <div className={headWrapCss}>
        <h5 className={h5Css}>
          My Orders
        </h5>
        <p className={subCss}>
          Track your orders, custom requests and offers
        </p>
      </div>

      {/* Filters */}
      <div className={filterRowCss}>
        {FILTERS.map(filter => (
          <button
            key={filter}
            type="button"
            onClick={() => setActiveFilter(filter)}
            className={filterBtn({ on: activeFilter === filter })}>
            {FILTER_LABELS[filter]}
            {filter === "requests" && newOfferCount > 0 && (
              <span className={filterNew({ look: activeFilter === filter ? "blueOn" : "blueOff" })}>
                {newOfferCount} new
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Date range */}
      <div className={dateRowCss}>
        <div className={dateFieldCss}>
          <DatePicker label="From" placeholder="Any date" value={fromDate} onChange={setFromDate} maxDate={toDate ?? undefined} />
        </div>
        <div className={dateFieldCss}>
          <DatePicker label="To" placeholder="Any date" value={toDate} onChange={setToDate} minDate={fromDate ?? undefined} />
        </div>
        {(fromDate || toDate) && (
          <button type="button" onClick={() => { setFromDate(null); setToDate(null); }} className={clearBtnCss}>
            Clear dates
          </button>
        )}
      </div>

      {/* Unified list — orders and custom requests/offers interleaved by date */}
      {rows.length === 0 ? (
        <div className={emptyTextCss}>
          <p>
            {activeFilter === "requests" ? "No custom requests or offers found" : "No orders found"}
          </p>
        </div>
      ) : (
        <div className={listCss}>
          {rows.map(row => {
            if (row.kind === "request") {
              const r = row.request;
              const isLoading = requestActionLoading === r.id;
              const chip = getRequestChip(r);
              const hasOffer = r.status !== "pending" && !!r.offer;
              const price = hasOffer && r.offer ? r.offer.total : r.budget;
              const timelineDays = hasOffer && r.offer ? r.offer.delivery_days : r.desired_timeline_days;

              return (
                <div key={`req-${r.id}`} className={cardCss}>
                  <div className={cardBody}>
                    <div className={headRowCss}>
                      <div className={avatarStackCss}>
                        <div className={css({ position: "relative", alignSelf: "flex-start" })}>
                          <ListAvatar initials={initials(r.freelancer.name)} />
                          {isNewOffer(r) && <span className={blueDotCss} />}
                        </div>
                        <div className={colCss}>
                          <div className={titleRowCss}>
                            <p className={titleCss}>
                              {r.service.title ?? "Custom request"}
                            </p>
                            <span className={chipNeutral}>Request</span>
                          </div>
                          <p className={byline}>
                            by {r.freelancer.name ?? "Unknown"}
                          </p>
                          <div className={metaRowCss}>
                            <span className={metaMonoCss}>
                              {`REQ-${String(r.id).padStart(6, "0")}`}
                            </span>
                            <span className={metaMutedCss}>
                              •
                            </span>
                            <span className={metaMutedCss}>
                              Request Date: {formatDate(r.created_at)}
                            </span>
                            <span className={metaMutedCss}>
                              •
                            </span>
                            <span className={metaMutedCss}>
                              Timeline: {timelineDays ? `${timelineDays} days` : "Custom scope"}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className={rightColCss}>
                        <h6 className={priceCss}>
                          {formatUsd(price)}
                        </h6>
                        <span className={statusChipCss} style={{ backgroundColor: chip.bgcolor, color: chip.color }}>
                          {chip.label}
                        </span>
                      </div>
                    </div>

                    {/* Offer received banner */}
                    {r.status === "offered" && (
                      <div className={alertInfoCss}>
                        <span className={alertIconCss} style={{ color: "#0071e3" }}><BellRing size={16} /></span>
                        <div className={alertMsgCss}>{isOfferExpired(r) ? "This offer ran out of time. Open it to message the freelancer or decline" : r.awaiting === "freelancer" ? "Your counter-offer is with the freelancer" : "An offer is waiting for you. Accept, counter or decline"}</div>
                      </div>
                    )}

                    {/* Actions */}
                    <div className={gridCss}>
                      {/* An offer waiting for the client: answer it straight from the card
                          (Accept → pay, Counter-offer, Decline); View Details stays. */}
                      {(() => {
                        const canAnswer = r.status === "offered" && !isOfferExpired(r) && r.awaiting === "client";
                        if (canAnswer) {
                          return (
                            <>
                              <div className={cx(gridCellCss, answerCellCss)}>
                                <button type="button" onClick={() => router.push(`/dashboard/custom-orders/${r.id}`)} className={listBtn({ tone: "grey" })}>
                                  View Details
                                </button>
                              </div>
                              <div className={cx(gridCellCss, answerCellCss)}>
                                <button type="button" onClick={() => router.push(`/dashboard/custom-orders/${r.id}?action=pay`)} className={listBtn({ tone: "blue" })}>
                                  <span className={startIconCss}><Check size={20} /></span>
                                  Accept
                                </button>
                              </div>
                              {!r.terms_agreed && (
                                <div className={cx(gridCellCss, answerCellCss)}>
                                  <button type="button" onClick={() => router.push(`/dashboard/custom-orders/${r.id}?action=counter`)} className={listBtn({ tone: "grey" })}>
                                    <span className={startIconCss}><Handshake size={20} /></span>
                                    Counter-offer
                                  </button>
                                </div>
                              )}
                              <div className={cx(gridCellCss, answerCellCss)}>
                                <button
                                  type="button"
                                  disabled={isLoading}
                                  onClick={() => handleWithdrawRequest(r.id, "Decline this offer? This closes the request and cannot be undone.")}
                                  className={listBtn({ tone: "red" })}>
                                  <span className={startIconCss}>{isLoading ? <Spinner size={14} /> : <XCircle size={20} />}</span>
                                  Decline
                                </button>
                              </div>
                            </>
                          );
                        }
                        return (
                          <>
                            {/* View Details - opens the request/offer detail */}
                            <div className={gridCellCss} style={{ gridColumn: r.status === "pending" || r.status === "offered" ? "span 6" : "span 12" }}>
                              <button type="button" onClick={() => router.push(`/dashboard/custom-orders/${r.id}`)} className={listBtn({ tone: "grey" })}>
                                View Details
                              </button>
                            </div>
                            {/* An offer the client can't answer right now (expired, or their counter is with the freelancer) */}
                            {r.status === "offered" && (
                              <div className={gridCellCss} style={{ gridColumn: "span 6" }}>
                                <button type="button" onClick={() => router.push(`/dashboard/custom-orders/${r.id}`)} className={listBtn({ tone: "blue" })}>
                                  <span className={startIconCss}><Handshake size={20} /></span>
                                  View offer
                                </button>
                              </div>
                            )}
                          </>
                        );
                      })()}

                      {/* Pending: Withdraw the request */}
                      {r.status === "pending" && (
                        <div className={gridCellCss} style={{ gridColumn: "span 6" }}>
                          <button
                            type="button"
                            disabled={isLoading}
                            onClick={() => handleWithdrawRequest(r.id)}
                            className={listBtn({ tone: "red" })}>
                            <span className={startIconCss}>{isLoading ? <Spinner size={14} /> : <XCircle size={20} />}</span>
                            Withdraw
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            }

            const order = row.order;
            const isCustom = !!order.custom_order_id;
            const isJobBased = !order.pricing_option_id && !isCustom;
            const orderTitle = order.service?.title ?? order.proposal?.job_post?.title ?? "Order";
            const freelancer = order.freelancer ?? order.proposal?.freelancer_profile;
            // What the client paid is stored on the order; the package price is only a fallback for old orders.
            const orderPrice = formatAmount(order.price ?? order.pricing_option?.price);
            const deliveryLabel = isCustom
              ? "Custom scope"
              : isJobBased
                ? `${deliveryText(order.proposal?.timeline_days)} (timeline)`
                : deliveryText(order.pricing_option?.delivery_time);

            return (
            <div key={order.id} className={cardCss}>
              <div className={cardBody}>
                <div className={headRowCss}>
                  <div className={avatarStackCss}>
                    <ListAvatar src={freelancer?.user?.avatar_url || undefined} alt={freelancer?.user?.name || "Freelancer"} />
                    <div className={colCss}>
                      <div className={titleRowCss}>
                        <p className={titleCss}>
                          {orderTitle}
                        </p>
                        {isCustom && <span className={chipNeutral}>Custom</span>}
                      </div>
                      <p className={byline}>
                        by {freelancer?.user?.name || "Unknown"}
                      </p>
                      <div className={metaRowCss}>
                        <span className={metaMonoCss}>
                          {order.reference ?? `ORD-${String(order.id).padStart(6, "0")}`}
                        </span>
                        <span className={metaMutedCss}>
                          •
                        </span>
                        <span className={metaMutedCss}>
                          Order Date: {formatDate(order.created_at)}
                        </span>
                        <span className={metaMutedCss}>
                          •
                        </span>
                        <span className={metaMutedCss}>
                          {isJobBased ? "Timeline" : "Delivery"}: {deliveryLabel}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className={rightColCss}>
                    <h6 className={priceCss}>
                      ${orderPrice}
                    </h6>
                    <span className={statusChipCss} style={{ backgroundColor: getStatusColor(order.status).bgcolor, color: getStatusColor(order.status).color }}>
                      {getStatusLabel(order.status)}
                    </span>
                    {order.status === "cancelled" && cancelledByText(order.cancelled_by, "client") && (
                      <span className={cancelledByCss}>{cancelledByText(order.cancelled_by, "client")}</span>
                    )}
                  </div>
                </div>

                {/* Delivery received banner */}
                {order.status === "delivered" && (
                  <div className={alertInfoCss}>
                    <span className={alertIconCss} style={{ color: "#0071e3" }}><BellRing size={16} /></span>
                    <div className={alertMsgCss}>Work delivered. Review and approve, or request a revision</div>
                  </div>
                )}

                {/* Actions */}
                <div className={gridCss}>
                  <div className={gridCellCss} style={{ gridColumn: "span 6" }}>
                    <button
                      type="button"
                      onClick={() => handleViewDetails(order)}
                      className={listBtn({ tone: "grey" })}>
                      View Details
                    </button>
                  </div>
                  <div className={gridCellCss} style={{ gridColumn: "span 6" }}>
                    <button
                      type="button"
                      onClick={() => order.conversation_id && router.push(`/dashboard/client/messages?id=${order.conversation_id}`)}
                      disabled={!order.conversation_id}
                      className={listBtn({ tone: "blue" })}>
                      <span className={startIconCss}><MessageCircle size={20} /></span>
                      Message Freelancer
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
          })}
        </div>
      )}

    </div>
  );
}

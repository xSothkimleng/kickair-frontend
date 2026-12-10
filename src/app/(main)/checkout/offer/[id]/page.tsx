"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useCustomOrder, useCoInvalidate } from "@/components/customOrders/hooks";
import { isOfferExpired } from "@/components/customOrders/offerRounds";
import CheckoutView, { CheckoutError, CheckoutLoading, CheckoutNotice } from "@/components/payment/CheckoutView";

// Paying for a custom offer (9.1c): the same checkout as a service package, so a client
// who is short can top up or pay by bank right here instead of leaving for the wallet.
export default function OfferCheckoutPage() {
  const router = useRouter();
  const id = Number(useParams().id);
  // Once paying has started the checkout stays on screen (processing, then success), even
  // though the offer is no longer open by then.
  const [paying, setPaying] = useState(false);
  const { data: order, isLoading, error } = useCustomOrder(id);
  const invalidate = useCoInvalidate();
  const backToOffer = () => router.push(`/dashboard/custom-orders/${id}`);

  if (isLoading) return <CheckoutLoading />;
  if (error || !order) return <CheckoutError message={error instanceof Error ? error.message : "Unable to load this offer"} onBack={() => router.back()} />;

  const offer = order.offer;
  const first = order.milestones?.[0];
  const expired = isOfferExpired(order);
  const payable = order.viewer_role === "client" && order.status === "offered" && order.awaiting === "client" && !expired && !!offer && !!first;
  if (!offer || !first || (!paying && !payable)) {
    return <CheckoutNotice text={expired ? "This offer ran out of time, so it can no longer be paid." : "This offer can't be paid right now."} actionLabel='Back to the offer' onAction={backToOffer} />;
  }

  // One payment for new offers; older split offers pay their first phase now.
  const total = Number(first.amount);
  const days = offer.delivery_days;

  return (
    <CheckoutView
      backLabel='Back to the offer'
      onBack={backToOffer}
      summary={{
        sellerName: order.freelancer.name || "Freelancer",
        title: order.service.title || "Custom order",
        tierTitle: offer.is_split ? `Custom offer · first payment (${first.title})` : "Custom offer",
        deliveryText: days ? `${days} ${days === 1 ? "day" : "days"} delivery` : null,
        revisionsText: offer.revisions != null ? `${offer.revisions} ${offer.revisions === 1 ? "revision" : "revisions"}` : null,
        descriptionText: offer.scope,
        priceLabel: offer.is_split ? "First payment" : "Custom offer",
      }}
      total={total}
      confirmTitle={offer.is_split ? first.title : "Custom offer"}
      purchase={async (_deposited, clientNote) => {
        setPaying(true);
        const accepted = await api.acceptCustomOrder(order.id, clientNote);
        await invalidate();
        return { orderId: accepted.order?.id ?? 0 };
      }}
      onViewOrder={(orderId) => router.push(orderId ? `/dashboard/orders/${orderId}` : `/dashboard/custom-orders/${order.id}`)}
      onDone={() => router.push("/dashboard/client?tab=orders")}
      topUpReturnNote='Top up, then come back to finish paying for the offer.'
    />
  );
}

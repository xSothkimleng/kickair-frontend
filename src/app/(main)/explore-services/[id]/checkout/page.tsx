"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Spinner } from "@/components/ds";
import { api, purchaseBlock } from "@/lib/api";
import { useServiceListingLive } from "@/hooks/useServiceListingLive";
import { qk } from "@/lib/queryKeys";
import { useAuth } from "@/components/context/AuthContext";
import { usePurchaseGate, type PurchaseSummary } from "@/components/purchase/PurchaseGate";
import { deliveryText, revisionsText } from "@/lib/serviceFormat";
import type { ServiceDetailResponse } from "@/types/service";
import type { CreateOrderResponse } from "@/types/order";
import { serviceCoverUrl } from "@/lib/serviceCover";
import { ListingChangedDialog, type ListingChange } from "@/components/payment";
import CheckoutView, { CheckoutError, CheckoutLoading, CheckoutNotice } from "@/components/payment/CheckoutView";

// Buying a service package. The payment part is the shared CheckoutView (also used by
// custom offers and job proposals); this page adds what is special to a service: the
// live "this service changed" check and the price guard.
function CheckoutContent() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const { user, loading: authLoading } = useAuth();
  const qc = useQueryClient();

  const serviceId = params.id as string;
  const pricingOptionId = searchParams.get("pricing_option_id");

  // Set when the service changed while checkout was open (edited, taken down, or repriced).
  const [listingChange, setListingChange] = useState<ListingChange | null>(null);

  // The freelancer edited or removed the service while this page was open: say so straight away.
  useServiceListingLive(Number(serviceId), (status) => {
    if (status === "active") return;
    setListingChange(c => c ?? (status === "pending_review"
      ? { code: "service_updating", message: "This service was just updated by the freelancer and is awaiting approval. Therefore, this service is temporarily not available." }
      : { code: "service_unavailable", message: "This service is no longer available. The freelancer has taken it off KickAir for now." }));
  });

  const { data: service, isLoading, error } = useQuery({
    queryKey: qk.services.detail(serviceId),
    queryFn: async () => {
      const r: ServiceDetailResponse = await api.get(`/api/services/${serviceId}`);
      return r.data;
    },
    enabled: !!serviceId,
  });

  const selectedPricing = service?.pricing_options?.find(p => p.id === Number(pricingOptionId)) ?? null;
  const total = selectedPricing ? Number(selectedPricing.price_raw) : 0;

  // Purchase gate — carries the order context and returns the buyer to this exact
  // checkout after they authenticate / add a client role.
  const gateSummary: PurchaseSummary | null =
    service && selectedPricing
      ? {
          imageUrl: serviceCoverUrl(service),
          title: service.title,
          tierLabel: selectedPricing.title,
          sellerName: service.freelancer_profile?.user?.name ?? null,
          metaLine: `${deliveryText(selectedPricing.delivery_time)} · ${revisionsText(selectedPricing.revisions)}`,
          amount: total,
        }
      : null;
  const { ensureCanPurchase, gateDialog } = usePurchaseGate({
    summary: gateSummary,
    redirectTo: `/explore-services/${serviceId}/checkout?pricing_option_id=${pricingOptionId ?? ""}`,
  });

  // Surface the login / client-role / KYC gate as soon as auth is resolved so an
  // unauthenticated (or ineligible) visitor never sees the payment wall unguarded.
  useEffect(() => {
    if (!authLoading) ensureCanPurchase();
  }, [authLoading, ensureCanPurchase]);

  if (isLoading) return <CheckoutLoading />;

  const isOwnService = !!(service && user?.is_freelancer && user.freelancer_profile?.id === service.freelancer_profile_id);
  if (isOwnService) {
    return <CheckoutNotice text='You cannot purchase your own service' actionLabel='Go back' onAction={() => router.back()} />;
  }

  if (error || !service || !selectedPricing) {
    return <CheckoutError message={error instanceof Error ? error.message : "Unable to load checkout"} onBack={() => router.back()} />;
  }

  const freelancerUser = service.freelancer_profile?.user;

  return (
    <CheckoutView
      backLabel='Back to Service'
      onBack={() => router.back()}
      summary={{
        sellerName: freelancerUser?.name || "Freelancer",
        sellerAvatar: freelancerUser?.avatar_url,
        sellerRating: service.rating_count > 0 && service.rating_average ? `★ ${Number(service.rating_average).toFixed(1)} (${service.rating_count})` : null,
        title: service.title,
        tierTitle: selectedPricing.title,
        deliveryText: deliveryText(selectedPricing.delivery_time),
        revisionsText: revisionsText(selectedPricing.revisions),
        descriptionHtml: selectedPricing.description,
        priceLabel: selectedPricing.title ? `${selectedPricing.title} package` : "Package",
      }}
      total={total}
      confirmTitle={`${selectedPricing.title} package`}
      ensureCanPurchase={ensureCanPurchase}
      // Make sure the service is still on sale at this price before any money moves.
      preCheck={async () => {
        try {
          await api.checkOrder(selectedPricing.id, total);
        } catch (e) {
          const block = purchaseBlock(e);
          if (block) {
            setListingChange(block);
            return false;
          }
          // Anything else: carry on, placing the order checks again.
        }
        return true;
      }}
      purchase={async (deposited, clientNote) => {
        let res: CreateOrderResponse;
        try {
          res = await api.post("/api/orders", { pricing_option_id: selectedPricing.id, expected_price: total, client_note: clientNote });
        } catch (e) {
          const block = purchaseBlock(e);
          if (block) {
            setListingChange({ ...block, deposited: deposited || undefined });
            if (deposited) qc.invalidateQueries({ queryKey: qk.wallet() });
          }
          throw e;
        }
        return { orderId: res.data.id, reference: res.data.reference };
      }}
      onBlocked={e => purchaseBlock(e) != null}
      onViewOrder={(id) => router.push(id ? `/dashboard/orders/${id}` : "/dashboard/client")}
      onDone={() => router.push("/explore-services")}>
      {gateDialog}
      <ListingChangedDialog
        change={listingChange}
        onBack={() => router.push(`/explore-services/${serviceId}`)}
        onReload={() => window.location.reload()}
        onBrowse={() => router.push("/explore-services")}
      />
    </CheckoutView>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "100vh" }}>
          <Spinner size={40} />
        </div>
      }>
      <CheckoutContent />
    </Suspense>
  );
}

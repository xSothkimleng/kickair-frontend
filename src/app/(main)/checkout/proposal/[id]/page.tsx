"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { qk } from "@/lib/queryKeys";
import CheckoutView, { CheckoutError, CheckoutLoading, CheckoutNotice } from "@/components/payment/CheckoutView";

const stripHtml = (html: string | null | undefined) => (html ?? "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

// Hiring a freelancer's proposal (10.6b): the same checkout as a service package, so a
// client who is short can top up or pay by bank right here.
export default function ProposalCheckoutPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const id = Number(useParams().id);
  // Once paying has started the checkout stays on screen (processing, then success), even
  // though the proposal is no longer pending by then.
  const [paying, setPaying] = useState(false);
  const { data: proposal, isLoading, error } = useQuery({
    queryKey: ["proposal-checkout", id],
    queryFn: () => api.getProposal(id),
    enabled: Number.isFinite(id),
  });
  const backToJob = () => (proposal ? router.push(`/dashboard/jobs/${proposal.job_post_id}/proposals`) : router.back());

  if (isLoading) return <CheckoutLoading />;
  if (error || !proposal) return <CheckoutError message={error instanceof Error ? error.message : "Unable to load this proposal"} onBack={() => router.back()} />;
  if (proposal.status !== "pending" && !paying) {
    return <CheckoutNotice text='This proposal is no longer open, so it cannot be paid.' actionLabel='Back to the job' onAction={backToJob} />;
  }

  const freelancer = proposal.freelancer_profile?.user;
  const days = proposal.timeline_days;

  return (
    <CheckoutView
      backLabel='Back to the proposals'
      onBack={backToJob}
      summary={{
        sellerName: freelancer?.name || "Freelancer",
        sellerAvatar: freelancer?.avatar_url ?? null,
        title: proposal.job_post?.title || "Job",
        tierTitle: "Job proposal",
        deliveryText: days ? `${days} ${days === 1 ? "day" : "days"} delivery` : null,
        descriptionText: stripHtml(proposal.cover_letter) || null,
        priceLabel: "Proposal price",
      }}
      total={Number(proposal.price)}
      confirmTitle='Job proposal'
      purchase={async (_deposited, clientNote) => {
        setPaying(true);
        const order = await api.approveProposal(proposal.id, clientNote);
        qc.invalidateQueries({ queryKey: qk.orders.all() });
        return { orderId: order.id, reference: order.reference };
      }}
      onViewOrder={(orderId) => router.push(orderId ? `/dashboard/orders/${orderId}` : "/dashboard/client?tab=service")}
      onDone={() => router.push(`/dashboard/jobs/${proposal.job_post_id}/proposals`)}
      topUpReturnNote='Top up, then come back to finish hiring.'
    />
  );
}

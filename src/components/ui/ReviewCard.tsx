"use client";

import { css } from "styled-system/css";
import { Avatar, Rating } from "@/components/ds";
import { FreelancerReview } from "@/lib/api";

interface ReviewCardProps {
  review: FreelancerReview;
}

function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

const cardCss = css({ bg: "white", borderRadius: "12px", borderWidth: "1px", borderStyle: "solid", borderColor: "rgba(0,0,0,0.08)", p: "24px" });
const headRow = css({ display: "flex", alignItems: "flex-start", gap: "16px" });
const headRowSpaced = css({ display: "flex", alignItems: "flex-start", gap: "16px", mb: "16px" });
const bodyCol = css({ flex: 1, minW: 0 });
const nameRow = css({ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", mb: "4px" });
const nameCss = css({ textStyle: "body", fontWeight: 600, color: "black" });
const dateCss = css({ textStyle: "micro", color: "ink3", flexShrink: 0 });
const commentCss = css({ textStyle: "ui", color: "ink2", pl: "56px" });
// An automatic rating says so, so buyers can tell it from a written review.
const autoCss = css({ textStyle: "meta", color: "ink3", pl: "56px", mt: "10px" });

export default function ReviewCard({ review }: ReviewCardProps) {
  const client = review.client_profile?.user;
  const name = client?.name || "Anonymous";
  const avatar = client?.avatar_url || undefined;

  return (
    <div className={cardCss}>
      <div className={review.comment ? headRowSpaced : headRow}>
        <Avatar src={avatar} name={name} px={40} />
        <div className={bodyCol}>
          <div className={nameRow}>
            <p className={nameCss}>{name}</p>
            <p className={dateCss}>{formatDate(review.created_at)}</p>
          </div>
          <Rating value={review.rating} size={14} readOnly />
        </div>
      </div>
      {review.comment && <p className={commentCss}>{review.comment}</p>}
      {review.is_automatic && <p className={autoCss}>Rated 5 stars automatically: the client didn&apos;t leave a review within 14 days of the order.</p>}
    </div>
  );
}

"use client";

import { ShieldAlert } from "lucide-react";
import { css } from "styled-system/css";
import type { Order } from "@/types/order";

const box = css({
  display: "flex",
  gap: "12px",
  alignItems: "flex-start",
  mb: "20px",
  p: "12px 16px",
  borderRadius: "10px",
  bg: "#FFF7ED",
  borderWidth: "1px",
  borderStyle: "solid",
  borderColor: "#FED7AA",
  color: "#7C2D12",
  textStyle: "body",
});
const icon = css({ flexShrink: 0, mt: "2px", color: "#C2410C" });

function shortDate(value: string): string {
  return new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/**
 * Tells one side of an open order that the other side is suspended or banned (13.3):
 * while they're finishing their orders this one still gets done; once they're locked
 * out, the choice is to wait (a suspension) or open a dispute.
 */
export default function CounterpartRestrictionNotice({ order }: { order: Pick<Order, "counterpart_restriction"> }) {
  const r = order.counterpart_restriction;
  if (!r) return null;

  const who = `The ${r.role}'s account`;
  const text =
    r.stage === "finishing"
      ? `${who} is ${r.kind === "banned" ? "banned" : "suspended"}. They can still finish this order.`
      : r.kind === "banned"
        ? `${who} has been banned. Open a dispute and an admin will decide.`
        : `${who} is suspended${r.ends_at ? ` until ${shortDate(r.ends_at)}` : ""}. You can wait, or open a dispute and an admin will decide.`;

  return (
    <div className={box} role="status">
      <ShieldAlert size={18} className={icon} />
      <p>{text}</p>
    </div>
  );
}

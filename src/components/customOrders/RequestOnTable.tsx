"use client";

import { Clock } from "lucide-react";
import { css, cx } from "styled-system/css";
import { CustomOrder } from "@/types/customOrder";
import { useCommissionRate } from "@/hooks/useCommissionRate";
import { MONEY, platformFee } from "@/lib/moneyTerms";
import { Money, coCard, coLabel } from "./kit";
import { firstName } from "./offerRounds";

// The money on a custom request before any offer exists (9.1a): the client's budget is
// what is on the table, read the same way as an offer's "On the table" box.
const card = cx(coCard, css({ p: "20px 22px" }));
const feeBox = css({ mt: "10px", p: "14px 16px", borderRadius: "12px", bg: "surface2", borderWidth: "1px", borderStyle: "solid", borderColor: "hairline", display: "flex", flexDirection: "column", gap: "6px" });
const feeRow = css({ display: "flex", justifyContent: "space-between", alignItems: "baseline", textStyle: "meta", color: "ink2" });
const feeVal = css({ fontVariantNumeric: "tabular-nums", fontWeight: 600, color: "ink" });
const feeNet = css({ display: "flex", justifyContent: "space-between", alignItems: "baseline", pt: "8px", mt: "2px", borderTopWidth: "1px", borderTopStyle: "solid", borderTopColor: "hairline", textStyle: "ui", fontWeight: 700, color: "ink" });
const payRow = css({ display: "flex", justifyContent: "space-between", alignItems: "baseline", textStyle: "ui", fontWeight: 700, color: "ink" });
const note = css({ display: "flex", gap: "8px", mt: "12px", textStyle: "meta", color: "ink2" });
const noteIcon = css({ color: "ink3", flexShrink: 0, mt: "2px" });

export default function RequestOnTable({ order, viewer }: { order: CustomOrder; viewer: "client" | "freelancer" }) {
  const rate = useCommissionRate();
  const budget = Number(order.budget) || 0;
  const fee = rate != null ? Math.round(budget * rate * 100) / 100 : null;
  const freelancer = firstName(order.freelancer.name ?? "the freelancer");

  return (
    <div className={card}>
      <p className={coLabel}>{viewer === "client" ? "On the table · your request" : "On the table · the client's request"}</p>
      <div className={feeBox}>
        {viewer === "client" ? (
          <div className={payRow}><span>{MONEY.youPay}</span><span className={feeVal}><Money value={budget} size="body" weight={700} cents /></span></div>
        ) : (
          <>
            <div className={feeRow}><span>{MONEY.clientPays}</span><span className={feeVal}><Money value={budget} size="body" weight={600} cents /></span></div>
            {rate != null && fee != null && <div className={feeRow}><span>{platformFee(Math.round(rate * 100))}</span><span className={feeVal}>−<Money value={fee} size="meta" weight={600} cents /></span></div>}
            {fee != null && <div className={feeNet}><span>{MONEY.youReceive}</span><span className={feeVal}><Money value={budget - fee} size="ui" weight={700} cents /></span></div>}
          </>
        )}
      </div>
      <p className={note}>
        <Clock size={15} className={noteIcon} />
        <span>
          {viewer === "client"
            ? `This is your budget. Nothing is charged until you accept an offer; ${freelancer} may offer a different price.`
            : "This is the client's budget. Your offer can keep it or change it."}
        </span>
      </p>
    </div>
  );
}

"use client";

import { AlertTriangle, RefreshCw, Store } from "lucide-react";
import { css } from "styled-system/css";
import { BareModal } from "@/components/ds/BareModal";
import { pillButton } from "./pill";
import { fmtUsd } from "./format";
import type { PurchaseBlock } from "@/lib/api";

export interface ListingChange extends PurchaseBlock {
  /** Money a bank payment already put in the buyer's wallet before the order was refused. */
  deposited?: number;
}

const bodyCss = css({ p: "28px 28px 8px", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: "12px" });
const iconCss = css({ w: "52px", h: "52px", borderRadius: "pill", bg: "#FFF7ED", color: "#EA580C", display: "flex", alignItems: "center", justifyContent: "center" });
const titleCss = css({ textStyle: "lead", fontWeight: 600, color: "heading" });
const textCss = css({ textStyle: "ui", color: "ink2" });
const noteCss = css({ textStyle: "ui", color: "ink", bg: "canvas", borderRadius: "10px", px: "14px", py: "10px", w: "100%", boxSizing: "border-box" });
const actionsCss = css({ display: "flex", flexDirection: "column", gap: "8px", p: "16px 28px 24px" });

const TITLE: Record<PurchaseBlock["code"], string> = {
  service_updating: "This service was just updated",
  service_unavailable: "This service is no longer available",
  price_changed: "The price has changed",
};

/**
 * Shown on checkout when the service changed while the page was open: the freelancer edited
 * it (it is back in review), it was taken down, or its price moved. It cannot be dismissed;
 * the buyer leaves checkout or reloads it to see the new price.
 */
export default function ListingChangedDialog({ change, onBack, onReload, onBrowse }: {
  change: ListingChange | null;
  onBack: () => void;
  onReload: () => void;
  onBrowse: () => void;
}) {
  return (
    <BareModal open={!!change} maxW="440px" closeOnInteractOutside={false} closeOnEscape={false}>
      {change ? (
        <>
          <div className={bodyCss}>
            <span className={iconCss} aria-hidden><AlertTriangle size={24} /></span>
            <p className={titleCss}>{TITLE[change.code]}</p>
            <p className={textCss}>{change.message}</p>
            <div className={noteCss}>
              {change.deposited
                ? `No order was placed. The ${fmtUsd(change.deposited)} you paid is in your KickAir wallet, ready for your next order.`
                : "You have not been charged."}
            </div>
          </div>
          <div className={actionsCss}>
            {change.code === "price_changed" ? (
              <button type="button" onClick={onReload} className={pillButton({ tone: "black", size: "lg", full: true })}>
                <RefreshCw size={16} /> See the new price
              </button>
            ) : (
              <button type="button" onClick={onBack} className={pillButton({ tone: "black", size: "lg", full: true })}>
                Back to the service
              </button>
            )}
            <button type="button" onClick={onBrowse} className={pillButton({ tone: "grey", size: "lg", full: true })}>
              <Store size={16} /> Browse other services
            </button>
          </div>
        </>
      ) : null}
    </BareModal>
  );
}

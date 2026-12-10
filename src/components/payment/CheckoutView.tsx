"use client";

import { useRef, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, Clock, CreditCard, Info, Lock, Plus, RotateCw, ShieldCheck, Wallet } from "lucide-react";
import { css, cva, cx } from "styled-system/css";
import { Alert, Spinner } from "@/components/ds";
import { api } from "@/lib/api";
import { qk } from "@/lib/queryKeys";
import RichTextDisplay from "@/components/ui/RichTextDisplay";
import { TextArea } from "@/components/ui/inputs";
import type { Wallet as WalletType } from "@/types/wallet";
import { pillButton } from "@/components/payment/pill";
import {
  AbaMethodSelector,
  Annot,
  PaymentOption,
  PayLogo,
  PaymentFooterLogos,
  PriceRow,
  StatusChip,
  TopUpDialog,
  fmtUsd,
  usePaymentProcessing,
  type AbaMethod,
} from "@/components/payment";
import { MONEY, escrowSentence } from "@/lib/moneyTerms";
import FundMilestoneDialog from "@/components/customOrders/FundMilestoneDialog";
import { PAYMENT_METHODS_TEXT } from "@/lib/paymentMethods";

type PaySource = "wallet" | "aba";

/** The API's limit for an order's client note. */
const NOTE_MAX = 1000;

/* ---- styles ---- */
const pageCss = css({ minH: "100vh", bg: "canvas", pb: "16px" });
const centeredCss = css({ minH: "100vh", bg: "canvas", display: "flex", justifyContent: "center", alignItems: "center", color: "accent" });
const containerCss = css({ w: "100%", boxSizing: "border-box", maxW: "1200px", mx: "auto" });
const headerBarCss = css({ bg: "#fff", borderBottomWidth: "1px", borderBottomStyle: "solid", borderBottomColor: "hairline" });
const headerInnerCss = css({ px: "24px", py: "16px" });
const backBtnCss = css({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "8px",
  boxSizing: "border-box",
  minW: "64px",
  p: "6px 8px",
  ml: "-4px",
  m: 0,
  border: "none",
  borderRadius: "4px",
  bg: "transparent",
  color: "ink2",
  textStyle: "meta",
  fontWeight: 500,
  cursor: "pointer",
  transition: "color .25s",
  _hover: { color: "#000", bg: "transparent" },
  "& svg": { display: "block", flexShrink: 0 },
});
const bodyCss = css({ px: { base: "16px", md: "32px" }, py: { base: "24px", md: "40px" } });
const titleRowCss = css({ display: "flex", justifyContent: "space-between", alignItems: "flex-end", mb: { base: "20px", md: "28px" }, gap: "16px" });
const titleColCss = css({ display: "flex", flexDirection: "column", gap: "8px" });
const titleCss = css({ textStyle: { base: "stat", md: "display" }, fontWeight: 600 });
const titleAsideCss = css({ display: { base: "none", md: "block" } });
const gridCss = css({ display: "grid", gridTemplateColumns: { base: "1fr", md: "1fr 1fr" }, gap: { base: "16px", md: "24px" }, alignItems: "start" });
const cardCss = css({
  bg: "surface",
  borderWidth: "1px",
  borderStyle: "solid",
  borderColor: "hairline",
  borderRadius: "card",
  p: { base: "22px", md: "28px" },
});
const labelCss = css({ textStyle: "eyebrow", fontWeight: 600, color: "ink3" });
const summaryHeadCss = css({ display: "flex", justifyContent: "space-between", alignItems: "center", mb: "18px" });
const sellerRowCss = css({ display: "flex", gap: "14px", mb: "18px", alignItems: "center" });
const sellerAvatarCss = css({
  boxSizing: "border-box",
  w: "48px",
  h: "48px",
  borderRadius: "50%",
  bg: "canvas",
  borderWidth: "1px",
  borderStyle: "solid",
  borderColor: "hairline",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  overflow: "hidden",
  flex: "none",
  fontWeight: 600,
  color: "ink2",
});
const sellerNameCss = css({ fontWeight: 600, textStyle: "body", overflowWrap: "anywhere" });
const sellerRatingCss = css({ textStyle: "meta", fontWeight: 500, color: "ink2" });
const serviceTitleCss = css({ textStyle: "lead", fontWeight: 500 });
const tierBoxCss = css({ borderWidth: "1px", borderStyle: "solid", borderColor: "hairline", borderRadius: "tile", p: "16px", mb: "20px" });
const tierHeadCss = css({ display: "flex", justifyContent: "space-between", alignItems: "center", mb: "12px", gap: "8px" });
const tierTitleCss = css({ fontWeight: 600, textStyle: "body" });
const tierMetaRowCss = css({ display: "flex", gap: "16px", flexWrap: "wrap" });
const metaCss = css({ display: "flex", alignItems: "center", gap: "6px", textStyle: "meta", fontWeight: 500, color: "ink2", "& svg": { color: "ink3", flexShrink: 0 } });
const tierDescCss = css({
  mt: "12px",
  textStyle: "ui",
  color: "ink2",
  "& p": { m: 0 },
  "& ul, & ol": { m: 0, pl: "20px" },
});
const priceColCss = css({ display: "flex", flexDirection: "column", gap: "12px" });
const noteWrapCss = css({ mb: "20px" });
const hairlineCss = css({ h: "1px", bg: "hairline" });
// Escrow is reassurance, not a warning: a quiet line (no box, no status tint) with a green shield.
const escrowCss = css({ display: "flex", alignItems: "flex-start", gap: "8px", mt: "16px" });
const escrowIconCss = css({ color: "successText", flex: "none", mt: "1px" });
const escrowTextCss = css({ textStyle: "meta", color: "ink2" });
const payHeadingCss = css({ textStyle: "title", fontWeight: 600 });
const optionsColCss = css({ display: "flex", flexDirection: "column", gap: "12px" });
const optionRowCss = css({ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" });
const optionLeftCss = css({ display: "flex", alignItems: "center", gap: "12px" });
const optionTitleCss = css({ fontWeight: 600, textStyle: "body" });
const optionSubCss = css({ textStyle: "ui", color: "ink2" });
const payLogosCss = css({ display: "flex", gap: "6px", flexShrink: 0 });
const iconTileCss = css({ w: "38px", h: "38px", borderRadius: "10px", bg: "rgba(0,0,0,0.05)", display: "flex", alignItems: "center", justifyContent: "center", flex: "none", color: "ink" });
const lowBalanceCss = css({
  mt: "16px",
  p: "16px",
  borderWidth: "1px",
  borderStyle: "solid",
  borderColor: "errorTint",
  bg: "errorTint",
  borderRadius: "cardSm",
});
const lowBalanceHeadCss = css({ display: "flex", gap: "8px", mb: "10px", alignItems: "center", color: "errorText" });
const lowBalanceTitleCss = css({ textStyle: "ui", fontWeight: 600, color: "errorText" });
const lowBalanceTextCss = css({ textStyle: "ui", color: "errorText" });
const topUpBtnCss = css({ px: "16px", fontWeight: 500 });
/* Wallet arithmetic under the payment options — same three rows as the custom-order payment dialog. */
const walletMathCss = css({
  display: "flex",
  flexDirection: "column",
  gap: "10px",
  mt: "16px",
  p: "14px 16px",
  borderWidth: "1px",
  borderStyle: "solid",
  borderColor: "hairline",
  borderRadius: "12px",
});
const walletAfterRowCss = css({ display: "flex", justifyContent: "space-between", alignItems: "center" });
const walletAfterLabelCss = css({ textStyle: "body", fontWeight: 600, color: "ink" });
const walletAfterValueCss = cva({
  base: { textStyle: "body", fontWeight: 600, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" },
  variants: { short: { true: { color: "errorText" }, false: { color: "ink" } } },
});
const abaWrapCss = css({ mt: "18px" });
const ctaWrapCss = css({ mt: "22px" });
const secureNoteCss = css({ display: "flex", justifyContent: "center", alignItems: "center", gap: "6px", mt: "12px", color: "ink3" });
const secureNoteTextCss = css({ textStyle: "meta" });
const footerCss = css({ borderTopWidth: "1px", borderTopStyle: "solid", borderTopColor: "hairline", mt: "24px", pt: "24px" });
const ownWrapCss = css({ minH: "100vh", bg: "canvas", display: "flex", alignItems: "center", justifyContent: "center" });
const ownInnerCss = css({ textAlign: "center" });
const ownTextCss = css({ textStyle: "lead", fontWeight: 600 });
const ownBtnCss = css({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  boxSizing: "border-box",
  minW: "64px",
  minH: "36.5px",
  p: "5px 15px",
  m: 0,
  bg: "transparent",
  color: "#000",
  borderWidth: "1px",
  borderStyle: "solid",
  borderColor: "rgba(25, 118, 210, 0.5)",
  borderRadius: "112px",
  textStyle: "body",
  fontWeight: 500,
  cursor: "pointer",
  transition: "background-color .25s, border-color .25s",
  _hover: { bg: "rgba(25, 118, 210, 0.04)", borderColor: "#1976d2" },
});
const errorWrapCss = css({ px: "24px", py: "32px" });


export interface CheckoutSummary {
  sellerName: string;
  sellerAvatar?: string | null;
  sellerRating?: string | null;
  /** The service, custom order or job being paid for. */
  title: string;
  /** Package / "Custom offer" / "Job proposal". */
  tierTitle: string;
  deliveryText?: string | null;
  revisionsText?: string | null;
  /** Rich text (a package description) or plain text (an offer's scope, a cover letter). */
  descriptionHtml?: string | null;
  descriptionText?: string | null;
  /** Label of the price row, e.g. "Basic package", "Custom offer". */
  priceLabel: string;
}

export interface CheckoutViewProps {
  backLabel: string;
  onBack: () => void;
  summary: CheckoutSummary;
  total: number;
  /** Title of the "pay from wallet" confirmation. */
  confirmTitle: string;
  /** Runs right before any money moves; return false to stop (e.g. the listing changed). */
  preCheck?: () => Promise<boolean>;
  /**
   * Creates the order once the money is in the wallet (after any bank top-up).
   * `clientNote` is the buyer's optional "Note for the freelancer" (null when blank).
   */
  purchase: (deposited: number, clientNote: string | null) => Promise<{ orderId: number; reference?: string | null }>;
  /** Errors that the page explains itself (a dialog), so the failure screen stays away. */
  onBlocked?: (e: unknown) => boolean;
  /** "View order" on the success screen. */
  onViewOrder: (orderId: number | null) => void;
  onDone: () => void;
  /** Login / client-role / verification gate; returns false when the buyer can't pay yet. */
  ensureCanPurchase?: () => boolean;
  topUpReturnNote?: string;
  /** Extra dialogs the page owns (gate, listing changed). */
  children?: ReactNode;
}

/** Back bar used by every checkout page and its error / notice states. */
export function CheckoutHeaderBar({ onBack, label }: { onBack: () => void; label: string }) {
  return (
    <div className={headerBarCss}>
      <div className={cx(containerCss, headerInnerCss)}>
        <button type='button' onClick={onBack} className={backBtnCss}>
          <ArrowLeft size={20} />
          {label}
        </button>
      </div>
    </div>
  );
}

export function CheckoutLoading() {
  return (
    <div className={centeredCss}>
      <Spinner size={40} />
    </div>
  );
}

/** A full-page message with one button (own service, offer no longer open…). */
export function CheckoutNotice({ text, actionLabel, onAction }: { text: string; actionLabel: string; onAction: () => void }) {
  return (
    <div className={ownWrapCss}>
      <div className={ownInnerCss}>
        <p className={ownTextCss}>{text}</p>
        <button type='button' onClick={onAction} className={ownBtnCss}>
          {actionLabel}
        </button>
      </div>
    </div>
  );
}

export function CheckoutError({ message, onBack }: { message: string; onBack: () => void }) {
  return (
    <div className={css({ minH: "100vh", bg: "canvas" })}>
      <CheckoutHeaderBar onBack={onBack} label='Go Back' />
      <div className={cx(containerCss, errorWrapCss)}>
        <Alert tone='error'>{message}</Alert>
      </div>
    </div>
  );
}

/**
 * The ONE checkout: order summary on the left, "How would you like to pay?" on the right,
 * with wallet balance, inline top-up when it is short, ABA bank payment of the shortfall,
 * the wallet confirmation and the processing / success screens. Service packages, custom
 * offers and job proposals all pay here (9.1c); each page only says what is bought and how
 * the order is created.
 */
export default function CheckoutView({
  backLabel, onBack, summary, total, confirmTitle, preCheck, purchase, onBlocked,
  onViewOrder, onDone, ensureCanPurchase, topUpReturnNote, children,
}: CheckoutViewProps) {
  const qc = useQueryClient();
  const [paySource, setPaySource] = useState<PaySource | null>(null);
  const [abaMethod, setAbaMethod] = useState<AbaMethod | null>(null);
  const [topUpOpen, setTopUpOpen] = useState(false);
  // Paying from the wallet asks once more before the money moves; a bank payment already has its own review step.
  const [confirmOpen, setConfirmOpen] = useState(false);
  const createdOrderId = useRef<number | null>(null);
  const [orderReference, setOrderReference] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  // Optional words for the freelancer; shown on the order card in the chat and on the order page.
  const [clientNote, setClientNote] = useState("");

  const { data: wallet } = useQuery({
    queryKey: qk.wallet(),
    queryFn: async () => (await api.get("/api/wallet")).data as WalletType,
  });

  const balance = wallet ? parseFloat(wallet.available_balance_raw) : 0;
  const insufficient = balance < total;
  const topUpSuggested = Math.max(10, Math.ceil((total - balance) / 5) * 5);
  // Wallet-as-hub: ABA only ever tops up the exact shortfall — the wallet then
  // funds the full price into escrow. The client never pays more than the price.
  const shortfall = Math.max(0, Math.round((total - balance) * 100) / 100);
  const walletCovers = Math.round((total - shortfall) * 100) / 100;
  // What a bank payment charges: the shortfall when the wallet covers part, otherwise the full price.
  const bankCharge = shortfall > 0 ? shortfall : total;

  const flow = usePaymentProcessing({
    context: "checkout",
    merchant: "KickAir",
    perform: async () => {
      // ABA path: whatever the bank was charged goes into the wallet first, then the
      // wallet funds the full order: one pool, one escrow entry.
      let deposited = 0;
      if (paySource === "aba") {
        await api.post("/api/wallet/deposit", { amount: bankCharge });
        deposited = bankCharge;
      }
      const res = await purchase(deposited, clientNote.trim() || null);
      createdOrderId.current = res.orderId;
      setOrderReference(res.reference ?? `ORD-${String(res.orderId).padStart(6, "0")}`);
      await qc.invalidateQueries({ queryKey: qk.wallet() });
      qc.invalidateQueries({ queryKey: qk.orders.all() });
      qc.invalidateQueries({ queryKey: qk.dashboard.client() });
    },
    onSuccessPrimary: () => onViewOrder(createdOrderId.current),
    onSuccessDone: onDone,
    reference: { success: orderReference ?? undefined },
    onBlocked,
  });

  const canPay = paySource === "wallet" ? !insufficient : paySource === "aba" && !!abaMethod;

  // What this order does to the wallet. Shown from the start (the wallet is the default way
  // to pay) and whenever the wallet pays some of it; a bank transfer that covers the whole
  // price leaves the wallet out of the picture.
  const viaBank = paySource === "aba";
  const walletPart = viaBank ? (shortfall > 0 ? walletCovers : 0) : total;
  const showWalletMath = wallet != null && (!viaBank || walletPart > 0);
  const walletShort = !viaBank && insufficient;

  const handleConfirm = async () => {
    if (ensureCanPurchase && !ensureCanPurchase()) return;
    if (preCheck) {
      setChecking(true);
      try {
        if (!(await preCheck())) return;
      } finally {
        setChecking(false);
      }
    }
    if (paySource === "wallet" && !insufficient) setConfirmOpen(true);
    // ABA charges only the shortfall (or the full price when the wallet is empty).
    else if (paySource === "aba" && abaMethod) flow.startAba(abaMethod, bankCharge);
  };

  const { sellerName } = summary;

  return (
    <div className={pageCss}>
      <CheckoutHeaderBar onBack={onBack} label={backLabel} />

      <div className={cx(containerCss, bodyCss)}>
        {/* Title */}
        <div className={titleRowCss}>
          <div className={titleColCss}>
            <Annot>{["STEP 1 · order initiated", "STEP 3 · proceed to checkout"]}</Annot>
            <p className={titleCss}>Checkout</p>
          </div>
          <div className={titleAsideCss}>
            <Annot>Billing address skipped (STEP 5, digital service)</Annot>
          </div>
        </div>

        <div className={gridCss}>
          {/* ---- Order summary ---- */}
          <div className={cardCss}>
            <div className={summaryHeadCss}>
              <span className={labelCss}>Order summary</span>
              <Annot>STEP 2</Annot>
            </div>

            <div className={sellerRowCss}>
              <div className={sellerAvatarCss}>
                {summary.sellerAvatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={summary.sellerAvatar} alt={sellerName} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                ) : (
                  sellerName.charAt(0)
                )}
              </div>
              <div className={css({ minW: 0 })}>
                <p className={sellerNameCss}>{sellerName}</p>
                {summary.sellerRating && <p className={sellerRatingCss}>{summary.sellerRating}</p>}
              </div>
            </div>

            <p className={serviceTitleCss}>{summary.title}</p>

            <div className={tierBoxCss}>
              <div className={tierHeadCss}>
                <p className={tierTitleCss}>{summary.tierTitle}</p>
              </div>
              {(summary.deliveryText || summary.revisionsText) && (
                <div className={tierMetaRowCss}>
                  {summary.deliveryText && <span className={metaCss}><Clock size={14} /> {summary.deliveryText}</span>}
                  {summary.revisionsText && <span className={metaCss}><RotateCw size={14} /> {summary.revisionsText}</span>}
                </div>
              )}
              {summary.descriptionHtml ? (
                <div className={tierDescCss}><RichTextDisplay value={summary.descriptionHtml} /></div>
              ) : summary.descriptionText ? (
                <div className={tierDescCss}><p className={css({ whiteSpace: "pre-wrap" })}>{summary.descriptionText}</p></div>
              ) : null}
            </div>

            <div className={noteWrapCss}>
              <TextArea
                label={`Note for ${sellerName.split(" ")[0]} (optional)`}
                value={clientNote}
                onChange={setClientNote}
                placeholder="Anything they should know before starting: links, sizes, colours, a deadline…"
                minRows={2}
                maxRows={6}
                maxLength={NOTE_MAX}
              />
            </div>

            <div className={priceColCss}>
              <PriceRow label={summary.priceLabel} value={fmtUsd(total)} />
              {paySource === "aba" && shortfall > 0 && (
                <>
                  <PriceRow label='Paid from wallet' value={`−${fmtUsd(walletCovers)}`} />
                  <PriceRow label={`${MONEY.topUp} via bank transfer`} value={fmtUsd(shortfall)} />
                </>
              )}
              <div className={hairlineCss} />
              {paySource === "aba" && shortfall > 0 ? (
                <PriceRow label='Charged now' sub='USD · only the shortfall' value={fmtUsd(shortfall)} strong />
              ) : (
                <PriceRow label={MONEY.youPay} sub='USD · charged once' value={fmtUsd(total)} strong />
              )}
            </div>

            <div className={escrowCss}>
              <ShieldCheck size={16} className={escrowIconCss} />
              <p className={escrowTextCss}>
                {escrowSentence(sellerName.split(" ")[0])}
              </p>
            </div>
          </div>

          {/* ---- How to pay ---- */}
          <div className={cardCss}>
            <p className={payHeadingCss}>How would you like to pay?</p>

            <div className={optionsColCss}>
              <PaymentOption selected={paySource === "wallet"} onClick={() => setPaySource("wallet")}>
                <div className={optionRowCss}>
                  <div className={optionLeftCss}>
                    <span className={iconTileCss}>
                      <Wallet size={20} />
                    </span>
                    <div>
                      <p className={optionTitleCss}>{MONEY.availableBalance}</p>
                      <p className={optionSubCss}>{fmtUsd(balance)} available</p>
                    </div>
                  </div>
                  {insufficient && <StatusChip status='error' dot={false}>Low</StatusChip>}
                </div>
              </PaymentOption>

              <PaymentOption selected={paySource === "aba"} onClick={() => setPaySource("aba")}>
                <div className={optionRowCss}>
                  <div className={optionLeftCss}>
                    <span className={iconTileCss}>
                      <CreditCard size={20} />
                    </span>
                    <div>
                      <p className={optionTitleCss}>Bank Transfer</p>
                      <p className={optionSubCss}>
                        {shortfall > 0 && shortfall < total
                          ? `Tops up the ${fmtUsd(shortfall)} shortfall, wallet covers the rest`
                          : PAYMENT_METHODS_TEXT}
                      </p>
                    </div>
                  </div>
                  <div className={payLogosCss}>
                    {(["visa", "mc"] as const).map(l => (
                      <PayLogo key={l} id={l} size='sm' />
                    ))}
                  </div>
                </div>
              </PaymentOption>
            </div>

            {showWalletMath && (
              <div className={walletMathCss}>
                <PriceRow label={MONEY.availableBalance} value={fmtUsd(balance)} />
                <PriceRow label={viaBank ? "Paid from wallet" : MONEY.youPay} value={`−${fmtUsd(walletPart)}`} />
                <div className={hairlineCss} />
                <div className={walletAfterRowCss}>
                  <p className={walletAfterLabelCss}>{walletShort ? MONEY.shortBy : MONEY.balanceAfter}</p>
                  <p className={walletAfterValueCss({ short: walletShort })}>
                    {fmtUsd(walletShort ? total - balance : Math.max(0, balance - walletPart))}
                  </p>
                </div>
              </div>
            )}

            {/* Insufficient balance inline path */}
            {paySource === "wallet" && insufficient && (
              <div className={lowBalanceCss}>
                <div className={lowBalanceHeadCss}>
                  <Info size={16} />
                  <p className={lowBalanceTitleCss}>Insufficient balance</p>
                </div>
                <p className={lowBalanceTextCss}>
                  You need {fmtUsd(total - balance)} more to cover this order. Top up your wallet to continue.
                </p>
                <button
                  type='button'
                  onClick={() => setTopUpOpen(true)}
                  className={cx(pillButton({ tone: "grey", size: "sm" }), topUpBtnCss)}>
                  <Plus size={15} />
                  {MONEY.topUp} {fmtUsd(topUpSuggested)}
                </button>
              </div>
            )}

            {/* ABA method selector (step 6) */}
            {paySource === "aba" && (
              <div className={abaWrapCss}>
                <AbaMethodSelector value={abaMethod} onChange={setAbaMethod} />
              </div>
            )}

            <div className={ctaWrapCss}>
              <button
                type='button'
                disabled={!canPay || checking}
                onClick={handleConfirm}
                className={pillButton({ tone: "black", size: "lg", full: true })}>
                {checking ? <Spinner size={16} /> : paySource === "wallet" ? <Check size={16} /> : <Lock size={16} />}
                {paySource === "wallet"
                  ? MONEY.acceptAndPay
                  : shortfall > 0
                    ? `${MONEY.acceptAndPay} via ABA`
                    : MONEY.acceptAndPay}
              </button>
              <div className={secureNoteCss}>
                <Lock size={12} />
                <p className={secureNoteTextCss}>Secured bank transfer · you can review before paying</p>
              </div>
            </div>
          </div>
        </div>

        <div className={footerCss}>
          <PaymentFooterLogos variant='light' />
        </div>
      </div>

      {/* Overlays */}
      <TopUpDialog
        open={topUpOpen}
        onClose={() => setTopUpOpen(false)}
        currentBalance={balance}
        suggestedAmount={topUpSuggested}
        returnNote={topUpReturnNote ?? "Top up, then come back to finish your order."}
        onSuccess={() => qc.invalidateQueries({ queryKey: qk.wallet() })}
      />
      <FundMilestoneDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        milestoneTitle={confirmTitle}
        amount={total}
        onConfirm={() => { setConfirmOpen(false); flow.startWallet(total); }}
        submitting={false}
      />
      {flow.overlay}
      {children}
    </div>
  );
}

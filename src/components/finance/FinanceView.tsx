"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { Wallet as WalletIcon, Plus as AddIcon, ArrowUp as ArrowUpIcon, ArrowDown as ArrowDownIcon, ShieldCheck as ShieldIcon, Clock as PendingIcon } from "lucide-react";
import { css } from "styled-system/css";
import { tapTarget } from "@/components/ds/tap";
import { Spinner } from "@/components/ds";
import { api } from "@/lib/api";
import { qk } from "@/lib/queryKeys";
import { Wallet, Transaction, TransactionRole } from "@/types/wallet";
import { Annot, StatusChip, TopUpDialog, WithdrawDialog, fmtUsd } from "@/components/payment";
import { MONEY } from "@/lib/moneyTerms";
import { formatAmount } from "@/lib/format";

// Rows never change after they are written (7.3), so the filters are by meaning, not by status.
type FlowFilter = "all" | "in" | "out" | "hold";
const FLOW_FILTERS: [FlowFilter, string][] = [
  ["all", "All"],
  ["in", "Money in"],
  ["out", "Money out"],
  ["hold", "On hold"],
];

/** "space" = this space's side of the wallet plus top-ups and withdrawals, which belong to both. */
type RoleFilter = "space" | "all" | "account";
type Mode = "client" | "freelancer";

/**
 * What each space shows. One wallet sits behind both, so "Available balance" is the same
 * figure on either side; the two cards beside it and the default history view follow the space.
 */
const SPACE: Record<Mode, { role: TransactionRole; filterLabel: string; historySub: string }> = {
  client: {
    role: "buyer",
    filterLabel: "Client space",
    historySub: "What you paid, what came back, and your top-ups and withdrawals.",
  },
  freelancer: {
    role: "seller",
    filterLabel: "Freelancer space",
    historySub: "What you earned, what is still pending, and your top-ups and withdrawals.",
  },
};

type Flow = "in" | "out" | "info";
type ChipTone = "completed" | "pending" | "failed";
interface Display { label: string; flow: Flow; hold?: boolean; state: string; tone: ChipTone }

/**
 * How each kind of row reads: its label, whether money came in or went out, and a fixed
 * state. Rows written since 7.3 never change; rows written before were edited in place, so
 * for those the stored status still decides the state.
 */
function typeDisplay(t: Transaction): Display {
  const legacy = (pending: [string, ChipTone]): [string, ChipTone] =>
    t.status === "completed" ? ["Released", "completed"] : t.status === "cancelled" ? ["Cancelled", "failed"] : pending;
  switch (t.type) {
    case "deposit": return { label: MONEY.topUp, flow: "in", state: "Added", tone: "completed" };
    case "withdrawal": {
      const [state, tone]: [string, ChipTone] = t.status === "completed" ? ["Paid", "completed"] : t.status === "cancelled" ? ["Returned", "failed"] : ["Sent for approval", "pending"];
      return { label: "Withdrawal requested", flow: "out", state, tone };
    }
    case "withdrawal_paid": return { label: "Withdrawal paid", flow: "info", state: "Sent to your bank", tone: "completed" };
    case "withdrawal_returned": return { label: "Withdrawal returned", flow: "in", state: "Back in your balance", tone: "completed" };
    case "payment": { const [state, tone] = legacy(["On hold for the order", "pending"]); return { label: "Paid into escrow", flow: "out", hold: true, state, tone }; }
    case "release": return { label: "Released to the freelancer", flow: "info", state: "Paid out", tone: "completed" };
    case "refund": return { label: "Refund", flow: "in", state: "Back in your balance", tone: "completed" };
    case "earning": { const [state, tone] = legacy(["On hold", "pending"]); return { label: "Earning on hold", flow: "info", hold: true, state, tone }; }
    case "clearance": return { label: MONEY.earningReleased, flow: "in", state: "In your balance", tone: "completed" };
    case "earning_cancelled": return { label: "Earning cancelled", flow: "info", state: "Removed from on hold", tone: "failed" };
    case "dispute_release":
      return t.role === "buyer"
        ? { label: "Released to the freelancer (dispute decision)", flow: "info", state: "Paid out", tone: "completed" }
        : { label: "Earning released (dispute decision)", flow: "in", state: "In your balance", tone: "completed" };
    case "dispute_refund":
      return t.role === "buyer"
        ? { label: "Refund (dispute decision)", flow: "in", state: "Back in your balance", tone: "completed" }
        : { label: MONEY.refundedToClient, flow: "info", state: "Refunded", tone: "failed" };
    default: return { label: "Transaction", flow: "info", state: t.status, tone: "completed" };
  }
}

const ROLE_TAG: Record<TransactionRole, { label: string; color: string; bg: string }> = {
  buyer: { label: "As client", color: "#92400E", bg: "rgba(234,88,12,0.08)" },
  seller: { label: "As freelancer", color: "#166534", bg: "rgba(22,163,74,0.08)" },
  account: { label: "Account", color: "#475569", bg: "rgba(0,0,0,0.05)" },
};

// ─── Styles ──────────────────────────────────────────────────────────────────

const loadingBlock = css({ display: "flex", justifyContent: "center", alignItems: "center", minH: "400px", color: "ink3" });
const errorBlock = css({ textAlign: "center", py: "48px" });
const errorText = css({ textStyle: "ui", color: "errorText" });
const retryBtn = css({
  display: "inline-flex", alignItems: "center", justifyContent: "center",
  minW: "64px", px: "8px", py: "6px", border: "none", borderRadius: "4px",
  bg: "transparent", color: "inherit", textStyle: "meta", fontWeight: 500,
  cursor: "pointer",
  _hover: { bg: "rgba(0,0,0,0.04)" },
});

const head = css({ display: "flex", flexDirection: "column", gap: "8px", mb: "24px" });
const headTitle = css({ textStyle: "stat", fontWeight: 600 });

const leftCol = css({ display: "flex", flexDirection: "column", gap: "16px", minW: 0 });
const balanceGrid = css({
  display: "grid", gap: "12px",
  gridTemplateColumns: { base: "1fr", sm: "repeat(3, minmax(0, 1fr))" },
});

const balanceCard = css({
  position: "relative", overflow: "hidden", display: "flex", flexDirection: "column",
  borderRadius: "card", p: "18px", color: "#fff",
  background: "linear-gradient(135deg, #000, rgba(0,0,0,0.82))",
});
const cardHead = css({ display: "flex", justifyContent: "space-between", alignItems: "center", mb: "12px" });
const cardHeadLeft = css({ display: "flex", alignItems: "center", gap: "7px", minW: 0 });
const dot = css({ w: "7px", h: "7px", borderRadius: "50%", flexShrink: 0 });
const balanceLabel = css({ textStyle: "meta", fontWeight: 500, color: "rgba(255,255,255,0.72)" });
const balanceAmountRow = css({ display: "flex", alignItems: "baseline", gap: "3.2px" });
const balanceCurrency = css({ textStyle: "lead", fontWeight: 500, color: "rgba(255,255,255,0.6)" });
const balanceValue = css({ fontVariantNumeric: "tabular-nums", textStyle: "stat", fontWeight: 600 });
const balanceNote = css({ textStyle: "micro", color: "rgba(255,255,255,0.5)" });
const balanceActions = css({ display: "flex", gap: "8px", mt: "auto", pt: "14px" });
const topUpBtn = css({
  display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px",
  flex: 1, minW: 0, h: "36px", px: "16px", borderRadius: "999px", border: "none",
  bg: "#fff", color: "#000", textStyle: "ui", fontWeight: 600,
  cursor: "pointer",
  _hover: { bg: "rgba(255,255,255,0.88)" },
  "& svg": { display: "block" },
});
const withdrawBtn = css({
  display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px",
  flex: 1, minW: 0, h: "36px", px: "16px", borderRadius: "999px", boxSizing: "border-box",
  borderWidth: "1px", borderStyle: "solid", borderColor: "rgba(255,255,255,0.28)",
  bg: "transparent", color: "#fff", textStyle: "ui", fontWeight: 600,
  cursor: "pointer",
  _hover: { bg: "rgba(255,255,255,0.1)", borderColor: "rgba(255,255,255,0.4)" },
  "& svg": { display: "block" },
});

const escrowCard = css({
  display: "flex", flexDirection: "column", bg: "surface",
  borderWidth: "1px", borderStyle: "solid", borderColor: "hairline",
  borderRadius: "card", p: "18px",
});
const escrowLabel = css({ textStyle: "meta", fontWeight: 500, color: "ink2" });
const escrowValue = css({ fontVariantNumeric: "tabular-nums", textStyle: "heading", fontWeight: 600 });
const escrowValueGreen = css({ fontVariantNumeric: "tabular-nums", textStyle: "heading", fontWeight: 600, color: "successText" });
// `mt: auto` never applied to these <p>s (globals.css resets p margins) — only the 4px padding did.
const escrowNote = css({ textStyle: "micro", color: "ink3", pt: "4px" });


const panel = css({
  bg: "surface", borderWidth: "1px", borderStyle: "solid", borderColor: "hairline",
  borderRadius: "card", p: { base: "18px", md: "24px" }, minW: 0,
});
const panelTitle = css({ textStyle: "title", fontWeight: 600 });
const panelSub = css({ textStyle: "meta", color: "ink3" });

const filterRow = css({ display: "flex", gap: "8px", flexWrap: "wrap", mb: "8px" });
const roleBtn = css(tapTarget, {
  h: "34px", px: "16px", borderRadius: "999px", cursor: "pointer", border: "none",
  textStyle: "ui", fontWeight: 500,
  bg: "rgba(0,0,0,0.05)", color: "ink2",
  _hover: { bg: "rgba(0,0,0,0.09)" },
  "&[data-active]": { bg: "#000", color: "#fff", _hover: { bg: "#000" } },
});
const statusBtn = css(tapTarget, {
  h: "28px", px: "12px", borderRadius: "999px", cursor: "pointer",
  textStyle: "meta", fontWeight: 500,
  borderWidth: "1px", borderStyle: "solid", borderColor: "hairline",
  bg: "transparent", color: "ink2",
  _hover: { borderColor: "hairlineStrong" },
  "&[data-active]": { borderColor: "#000", bg: "rgba(0,0,0,0.04)", color: "ink", _hover: { borderColor: "#000" } },
});

const emptyText = css({ textAlign: "center", py: "32px", textStyle: "body", color: "ink2" });
const txnRow = css({
  display: "flex", alignItems: "center", gap: "14px", py: "14px",
  "&[data-link]": { cursor: "pointer", borderRadius: "8px", _hover: { bg: "surface2" }, _focusVisible: { outline: "none", boxShadow: "focusRing" } },
  borderBottomWidth: "1px", borderBottomStyle: "solid", borderBottomColor: "hairline",
  "&:last-of-type": { borderBottomStyle: "none" },
});
const txnIcon = css({
  w: "40px", h: "40px", borderRadius: "10px", bg: "canvas",
  display: "flex", alignItems: "center", justifyContent: "center", flex: "none",
});
const txnMain = css({ flex: 1, minW: 0 });
const txnTitleRow = css({ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" });
const txnTitleCss = css({ textStyle: "body", fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxW: "100%" });
const txnTag = css({
  display: "inline-block", px: "7.2px", py: "1.6px", borderRadius: "999px",
  textStyle: "micro", fontWeight: 700, whiteSpace: "nowrap",
});
const txnMeta = css({ textStyle: "meta", fontWeight: 500, color: "ink2" });
const txnRef = css({ fontVariantNumeric: "tabular-nums" });
const txnRefLine = css({ textStyle: "micro", color: "ink3", fontVariantNumeric: "tabular-nums", mt: "2px" });
const openLink = css({ color: "ink2", fontWeight: 600 });
const txnNote = css({ textStyle: "meta", color: "ink3", fontStyle: "italic", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" });
const txnRight = css({ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "5px" });
const txnAmount = css({ fontVariantNumeric: "tabular-nums", textStyle: "body", fontWeight: 600 });

/**
 * The ONE wallet surface, identical in both spaces: same balance, same Top up
 * and Withdraw, same complete history (both roles, correctly labelled), with
 * the role-split escrow cards. Lifetime totals are demoted below the cards so
 * "money I have" is never confused with "money I've ever moved".
 */
export default function FinanceView({ mode }: { mode: Mode }) {
  const space = SPACE[mode];
  const roleFilters: [RoleFilter, string][] = [
    ["space", space.filterLabel],
    ["all", "All activity"],
    ["account", "Top-ups and withdrawals"],
  ];
  const [flowFilter, setFlowFilter] = useState<FlowFilter>("all");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("space");
  const [topUpOpen, setTopUpOpen] = useState(false);
  const [showWithdraw, setShowWithdraw] = useState(false);
  const queryClient = useQueryClient();
  const router = useRouter();

  const { data, isLoading, error, refetch } = useQuery({
    // Its own key under "wallet": checkout and the pay dialogs keep the bare wallet at
    // qk.wallet(), and sharing that key with this { wallet, transactions } shape made checkout
    // read the balance as NaN right after a visit to Finance. Invalidating qk.wallet() still
    // refreshes this one too (prefix match).
    queryKey: [...qk.wallet(), "finance"],
    queryFn: async () => {
      // Every transaction, not only the newest page: the filters below work on the whole history.
      const [walletResponse, transactions] = await Promise.all([
        api.get("/api/wallet"),
        api.getAllPages<Transaction>("/api/wallet/transactions"),
      ]);
      return { wallet: walletResponse.data as Wallet, transactions };
    },
  });

  const wallet = data?.wallet ?? null;
  const transactions = data?.transactions ?? [];
  const balance = wallet ? parseFloat(String(wallet.available_balance_raw)) : 0;
  const committed = wallet?.committed_to_orders_raw ?? 0;
  const pendingEarnings = wallet?.pending_earnings_raw ?? 0;
  const totalSpent = wallet ? parseFloat(String(wallet.total_spent_raw)) : 0;
  const totalEarned = wallet ? parseFloat(String(wallet.total_earnings_raw)) : 0;

  const refresh = async () => {
    await refetch();
    queryClient.invalidateQueries({ queryKey: mode === "client" ? qk.dashboard.client() : qk.dashboard.freelancer() });
  };

  const matchesRole = (role: TransactionRole | "account") =>
    roleFilter === "all" || role === "account" || (roleFilter === "space" && role === space.role);

  const matchesFlow = (t: Transaction) => {
    if (flowFilter === "all") return true;
    const d = typeDisplay(t);
    return flowFilter === "hold" ? !!d.hold : d.flow === flowFilter;
  };
  const filtered = transactions.filter(t => matchesFlow(t) && matchesRole(t.role ?? "account"));

  // Every row with an order opens it (on the side this row belongs to).
  const orderHref = (t: Transaction) =>
    t.order_id ? (t.role === "seller" ? `/dashboard/freelancer/orders/${t.order_id}` : `/dashboard/orders/${t.order_id}`) : null;

  const formatDate = (s: string) => new Date(s).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  const txnTitle = (t: Transaction) => t.metadata?.service_title || t.order?.service?.title || t.description || "Transaction";

  if (isLoading) {
    return (
      <div className={loadingBlock}>
        <Spinner size={32} />
      </div>
    );
  }

  if (error) {
    return (
      <div className={errorBlock}>
        <p className={errorText}>
          {error instanceof Error ? error.message : "Failed to fetch finance data"}
        </p>
        <button type="button" onClick={() => refetch()} className={retryBtn}>
          Try again
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className={head}>
        <Annot>{mode === "client" ? "Finance · client space" : "Finance · freelancer space"}</Annot>
        <p className={headTitle}>Wallet</p>
      </div>

      <div className={leftCol}>
        {/* Balance + role-split escrow */}
        <div className={balanceGrid}>
          {/* Available balance — identical in both modes */}
          <div className={balanceCard}>
            <div className={cardHead}>
              <div className={cardHeadLeft}>
                <span className={dot} style={{ background: "var(--colors-success)" }} />
                <span className={balanceLabel}>{MONEY.availableBalance}</span>
              </div>
              <WalletIcon size={15} color="rgba(255,255,255,0.5)" />
            </div>
            <div className={balanceAmountRow}>
              <span className={balanceCurrency}>$</span>
              <span className={balanceValue}>{formatAmount(balance)}</span>
            </div>
            <p className={balanceNote}>One wallet for both spaces · free to spend or withdraw</p>
            <div className={balanceActions}>
              <button type="button" onClick={() => setTopUpOpen(true)} className={topUpBtn}>
                <AddIcon size={15} />
                {MONEY.topUp}
              </button>
              <button type="button" onClick={() => setShowWithdraw(true)} className={withdrawBtn}>
                <ArrowUpIcon size={15} />
                Withdraw
              </button>
            </div>
          </div>

          {mode === "client" ? (
            <>
              {/* Committed to orders — money locked for orders in progress (amber, money out) */}
              <div className={escrowCard}>
                <div className={cardHead}>
                  <div className={cardHeadLeft}>
                    <span className={dot} style={{ background: "#EA580C" }} />
                    <span className={escrowLabel}>{MONEY.committedToOrders}</span>
                  </div>
                  <ShieldIcon size={15} className={css({ color: "ink3" })} />
                </div>
                <p className={escrowValue}>{fmtUsd(committed)}</p>
                <p className={escrowNote}>Held in escrow until you approve each delivery</p>
              </div>

              <div className={escrowCard}>
                <div className={cardHead}>
                  <div className={cardHeadLeft}>
                    <span className={dot} style={{ background: "var(--colors-ink3)" }} />
                    <span className={escrowLabel}>{MONEY.totalSpent}</span>
                  </div>
                  <ArrowUpIcon size={15} className={css({ color: "ink3" })} />
                </div>
                <p className={escrowValue}>{fmtUsd(totalSpent)}</p>
                <p className={escrowNote}>Paid for completed orders, all time</p>
              </div>
            </>
          ) : (
            <>
              {/* Pending earnings — coming in once the client approves (green, money in) */}
              <div className={escrowCard}>
                <div className={cardHead}>
                  <div className={cardHeadLeft}>
                    <span className={dot} style={{ background: "var(--colors-success)" }} />
                    <span className={escrowLabel}>{MONEY.pendingEarnings}</span>
                  </div>
                  <PendingIcon size={15} className={css({ color: "ink3" })} />
                </div>
                <p className={escrowValueGreen}>{fmtUsd(pendingEarnings)}</p>
                <p className={escrowNote}>Coming to you when your orders complete</p>
              </div>

              <div className={escrowCard}>
                <div className={cardHead}>
                  <div className={cardHeadLeft}>
                    <span className={dot} style={{ background: "var(--colors-ink3)" }} />
                    <span className={escrowLabel}>{MONEY.totalEarnings}</span>
                  </div>
                  <ArrowDownIcon size={15} className={css({ color: "ink3" })} />
                </div>
                <p className={escrowValue}>{fmtUsd(totalEarned)}</p>
                <p className={escrowNote}>Received from completed orders, after fees, all time</p>
              </div>
            </>
          )}
        </div>

        {/* Transaction history */}
        <div className={panel}>
          <p className={panelTitle}>Transaction history</p>
          <p className={panelSub}>{roleFilter === "all" ? "Both spaces together, every row tagged." : space.historySub}</p>

          <div className={filterRow}>
            {roleFilters.map(([k, label]) => (
              <button key={k} type="button" onClick={() => setRoleFilter(k)} className={roleBtn} data-active={roleFilter === k ? "" : undefined}>
                {label}
              </button>
            ))}
          </div>
          <div className={filterRow}>
            {FLOW_FILTERS.map(([k, label]) => (
              <button key={k} type="button" onClick={() => setFlowFilter(k)} className={statusBtn} data-active={flowFilter === k ? "" : undefined}>
                {label}
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <p className={emptyText}>No matching transactions.</p>
          ) : (
            <div>
              {filtered.map(t => {
                const display = typeDisplay(t);
                const roleTag = ROLE_TAG[t.role ?? "account"];
                const href = orderHref(t);
                return (
                  <div
                    key={t.id}
                    className={txnRow}
                    data-link={href ? "" : undefined}
                    role={href ? "link" : undefined}
                    tabIndex={href ? 0 : undefined}
                    onClick={href ? () => router.push(href) : undefined}
                    onKeyDown={href ? (e) => { if (e.key === "Enter") router.push(href); } : undefined}>
                    <div className={txnIcon}>
                      {display.flow === "in"
                        ? <ArrowDownIcon size={18} className={css({ color: "success" })} />
                        : display.flow === "out"
                          ? <ArrowUpIcon size={18} className={css({ color: "ink2" })} />
                          : <ShieldIcon size={16} className={css({ color: "ink3" })} />}
                    </div>
                    <div className={txnMain}>
                      <div className={txnTitleRow}>
                        <p className={txnTitleCss}>{txnTitle(t)}</p>
                        <span className={txnTag} style={{ color: roleTag.color, background: roleTag.bg }}>
                          {roleTag.label}
                        </span>
                      </div>
                      <p className={txnMeta}>
                        {display.label} · {formatDate(t.created_at)}
                        {t.order_reference ? <span className={txnRef}> · {t.order_reference}</span> : null}
                      </p>
                      <p className={txnRefLine}>
                        {t.reference}
                        {t.follows_reference ? <> · for {t.follows_reference}</> : null}
                        {t.metadata?.reference ? <> · Bank reference {String(t.metadata.reference)}</> : null}
                        {href ? <span className={openLink}> · Open order ›</span> : null}
                      </p>
                      {t.metadata?.note && (
                        <p className={txnNote}>
                          “{t.metadata.note}”
                        </p>
                      )}
                      {/* Why an admin declined a withdrawal. */}
                      {t.admin_note && (
                        <p className={txnNote}>
                          Reason: {t.admin_note}
                        </p>
                      )}
                    </div>
                    <div className={txnRight}>
                      <p className={txnAmount} style={{ color: display.flow === "in" ? "var(--colors-successText)" : display.flow === "out" ? "var(--colors-ink)" : "var(--colors-ink3)" }}>
                        {display.flow === "in" ? "+" : display.flow === "out" ? "–" : ""}{fmtUsd(Math.abs(parseFloat(t.amount_raw)))}
                      </p>
                      <StatusChip status={display.tone}>{display.state}</StatusChip>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <TopUpDialog open={topUpOpen} onClose={() => setTopUpOpen(false)} currentBalance={balance} suggestedAmount={25} />
      <WithdrawDialog open={showWithdraw} onClose={() => setShowWithdraw(false)} available={balance} onSuccess={refresh} />
    </div>
  );
}

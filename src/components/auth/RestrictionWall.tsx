"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { css } from "styled-system/css";
import type { RestrictedOpenOrder, User, UserRestriction } from "@/types/user";
import WithdrawDialog from "@/components/payment/WithdrawDialog";
import { fmtUsd } from "@/components/payment/format";
import { VerifyBody, VerifyButton, VerifyCard, VerifyHeadline, VerifyNotice, VerifyOverline } from "./verifyKit";

interface RestrictionWallProps {
  user: User & { restriction: UserRestriction };
  onRefresh: () => Promise<void>;
  onLogout: () => Promise<void>;
}

const gap20 = css({ mt: "20px" });
const strong = css({ color: "ink", fontWeight: 600 });
const sectionTitle = css({ textStyle: "ui", fontWeight: 600, color: "ink", mt: "28px", mb: "10px" });
const orderList = css({ display: "flex", flexDirection: "column", borderWidth: "1px", borderStyle: "solid", borderColor: "hairlineStrong" });
const orderRow = css({
  display: "flex",
  alignItems: "center",
  gap: "12px",
  px: "16px",
  py: "12px",
  color: "ink !important",
  textDecoration: "none",
  borderBottomWidth: "1px",
  borderBottomStyle: "solid",
  borderBottomColor: "hairline",
  "&:last-child": { borderBottom: "none" },
  _hover: { bg: "rgba(0,0,0,0.03)" },
});
const orderText = css({ flex: 1, minW: 0 });
const orderTitle = css({ textStyle: "ui", fontWeight: 600, color: "ink", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" });
const orderMeta = css({ textStyle: "meta", color: "ink3" });
const countdown = css({ textStyle: "heading", fontWeight: 600, color: "ink", fontVariantNumeric: "tabular-nums", mt: "6px" });
const actions = css({ mt: "28px", display: "flex", gap: "12px", flexWrap: "wrap" });
const footer = css({ mt: "36px", pt: "24px", borderTopWidth: "1px", borderTopStyle: "solid", borderTopColor: "hairline" });
const footerTitle = css({ textStyle: "ui", fontWeight: 600, color: "ink", mb: "4px" });
const footerBody = css({ textStyle: "ui", color: "ink3" });

const STATUS_LABEL: Record<string, string> = {
  pending: "Waiting to be accepted",
  active: "In progress",
  late: "Late",
  delivered: "Delivered, waiting for approval",
  revision_requested: "Changes requested",
  disputed: "In dispute",
};

/** Where an open order opens for this person: the client's or the freelancer's order page. */
export function restrictedOrderHref(order: RestrictedOpenOrder): string {
  return order.role === "client" ? `/dashboard/orders/${order.id}` : `/dashboard/freelancer/orders/${order.id}`;
}

function timeLeft(endsAt: string, now: number): string {
  const ms = new Date(endsAt).getTime() - now;
  if (ms <= 0) return "Ending now";
  const minutes = Math.ceil(ms / 60_000);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  const part = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
  if (days > 0) return `${part(days, "day")} ${part(hours, "hour")} left`;
  if (hours > 0) return `${part(hours, "hour")} ${part(mins, "minute")} left`;
  return `${part(mins, "minute")} left`;
}

function longDateTime(value: string): string {
  return new Date(value).toLocaleString("en-US", { month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
}

/**
 * Full-screen wall for a suspended or banned account (13.3). While they still have open
 * orders it lists them (those pages stay open); once locked out it shows the countdown
 * (suspension) or nothing more (ban). Either way they can withdraw their money and log
 * out; a banned person withdraws everything at once and the account closes once that's paid.
 */
export default function RestrictionWall({ user, onRefresh, onLogout }: RestrictionWallProps) {
  const r = user.restriction;
  const banned = r.kind === "banned";
  const finishing = r.stage === "finishing";
  const [now, setNow] = useState(() => Date.now());
  const [withdrawing, setWithdrawing] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  // The countdown ticks, and the account is re-read now and then: the suspension may have
  // ended, the last order may have closed, or an admin may have lifted it.
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 30_000);
    const refresh = setInterval(() => { onRefresh(); }, 60_000);
    const onFocus = () => { onRefresh(); };
    window.addEventListener("focus", onFocus);
    return () => { clearInterval(tick); clearInterval(refresh); window.removeEventListener("focus", onFocus); };
  }, [onRefresh]);

  useEffect(() => {
    if (r.ends_at && new Date(r.ends_at).getTime() <= now) onRefresh();
  }, [r.ends_at, now, onRefresh]);

  const money = r.money;
  const available = money?.available ?? 0;

  const logout = async () => {
    setLoggingOut(true);
    try { await onLogout(); } finally { setLoggingOut(false); }
  };

  return (
    <VerifyCard>
      <VerifyOverline>{banned ? "Account banned" : "Account suspended"}</VerifyOverline>
      <VerifyHeadline>
        {banned ? (
          <>Your account has<br />been banned.</>
        ) : (
          <>Your account is<br />suspended.</>
        )}
      </VerifyHeadline>

      {r.reason && (
        <div className={gap20}>
          <VerifyBody>
            <strong className={strong}>Reason:</strong> {r.reason}
          </VerifyBody>
        </div>
      )}

      {finishing ? (
        <>
          <div className={gap20}>
            <VerifyBody>
              You can still finish the {r.open_orders.length === 1 ? "order" : "orders"} below and message the{" "}
              {r.open_orders.length === 1 ? "person" : "people"} on {r.open_orders.length === 1 ? "it" : "them"}. Everything
              else is closed. When the last one ends, you&apos;ll be signed out
              {banned
                ? " and won't be able to use KickAir again."
                : r.days
                  ? `, and your ${r.days}-day suspension starts.`
                  : ", and your suspension lasts until our team lifts it."}
            </VerifyBody>
          </div>
          <div className={sectionTitle}>Your open {r.open_orders.length === 1 ? "order" : "orders"}</div>
          <div className={orderList}>
            {r.open_orders.map((o) => (
              <Link key={o.id} href={restrictedOrderHref(o)} className={orderRow}>
                <div className={orderText}>
                  <p className={orderTitle}>{o.title || `Order ORD-${String(o.id).padStart(6, "0")}`}</p>
                  <p className={orderMeta}>
                    {STATUS_LABEL[o.status] ?? o.status} · you&apos;re the {o.role}
                  </p>
                </div>
                <ChevronRight size={16} />
              </Link>
            ))}
          </div>
        </>
      ) : banned ? (
        <div className={gap20}>
          <VerifyBody>You can no longer use KickAir. You can still withdraw the money in your wallet, all at once.</VerifyBody>
        </div>
      ) : r.ends_at ? (
        <div className={gap20}>
          <VerifyBody>Your suspension ends on {longDateTime(r.ends_at)}.</VerifyBody>
          <p className={countdown}>{timeLeft(r.ends_at, now)}</p>
        </div>
      ) : (
        <div className={gap20}>
          <VerifyBody>Your suspension lasts until our team lifts it.</VerifyBody>
        </div>
      )}

      {money && money.withdrawal_waiting > 0 && (
        <VerifyNotice tone="success">
          Your withdrawal of {fmtUsd(money.withdrawal_waiting)} is waiting for approval.
          {banned && !finishing ? " Once it's paid, this account closes." : " We'll let you know when it's paid."}
        </VerifyNotice>
      )}
      {money && money.held > 0 && (
        <div className={gap20}>
          <VerifyBody>
            {fmtUsd(money.held)} is still held in open orders. You can withdraw it once those orders end.
          </VerifyBody>
        </div>
      )}

      <div className={actions}>
        {available > 0 && (
          <VerifyButton onClick={() => setWithdrawing(true)}>
            {banned ? `Withdraw everything (${fmtUsd(available)})` : "Withdraw money"}
          </VerifyButton>
        )}
        <VerifyButton variant="secondary" onClick={logout} disabled={loggingOut}>
          {loggingOut ? "Logging out…" : "Log out"}
        </VerifyButton>
      </div>

      <div className={footer}>
        <div className={footerTitle}>Think this is a mistake?</div>
        <p className={footerBody}>Reply to the email we sent you about this, or contact our support team.</p>
      </div>

      <WithdrawDialog
        open={withdrawing}
        onClose={() => setWithdrawing(false)}
        available={available}
        everything={banned}
        onSuccess={() => { onRefresh(); }}
      />
    </VerifyCard>
  );
}

const banner = css({
  bg: "ink",
  color: "#fff",
  px: { base: "16px", md: "24px" },
  py: "10px",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "12px",
  flexWrap: "wrap",
  textStyle: "ui",
  textAlign: "center",
});
const bannerLink = css({ color: "#fff !important", fontWeight: 600, textDecoration: "underline" });

/** Pages a person who is finishing their orders may still open: the orders and the chat. */
const FINISHING_PATHS = [
  /^\/dashboard\/orders\/\d+/,
  /^\/dashboard\/freelancer\/orders\/\d+/,
  /^\/dashboard\/custom-orders\/\d+/,
  /^\/dashboard\/(client|freelancer)\/messages/,
];

export function isFinishingPath(pathname: string | null): boolean {
  return !!pathname && FINISHING_PATHS.some((re) => re.test(pathname));
}

/** Shown on those pages, above the site, so it's clear only the orders are open. */
export function RestrictionBanner({ kind }: { kind: UserRestriction["kind"] }) {
  return (
    <div className={banner} role="status">
      <span>
        Your account is {kind === "banned" ? "banned" : "suspended"}. You can finish your open orders; everything else is closed.
      </span>
      <Link href="/" className={bannerLink}>
        Back to your open orders
      </Link>
    </div>
  );
}

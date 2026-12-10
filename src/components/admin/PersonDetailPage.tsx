"use client";

import { useState } from "react";
import Link from "next/link";
import { css, cx } from "styled-system/css";
import { ArrowLeft, Ban, Check, ClipboardList, ExternalLink, Mail, MapPin, PauseCircle, PlayCircle, Star, Wallet } from "lucide-react";
import { api, type AdminAccountStatus } from "@/lib/api";
import RichTextDisplay from "@/components/ui/RichTextDisplay";
import { OrdersTable } from "./OrdersPage";
import { useAdminAction, useOrders, useTransactions, useUser } from "./queries";
import { useToast } from "./toast";
import { Avatar, Btn, EmptyState, ErrorState, Field, Input, Loading, Modal, Pager, Panel, PanelHead, Pill, Select, Tabs, Textarea, grid, kvList, page, row, stack, table, text } from "./ui";
import { ago, dateTime, errorMessage, longDate, money, orderRef, shortDate, txnRef } from "./format";
import { accountPill, accountState, kycLabel, kycState, txnMeta } from "./labels";
import { MONEY } from "@/lib/moneyTerms";

const back = css({ display: "inline-flex", alignItems: "center", gap: "6px", textStyle: "ui", fontWeight: 500, color: "var(--td-ink-2) !important", mb: "14px", _hover: { color: "var(--td-ink) !important" } });
const banner = css({ display: "flex", alignItems: "center", gap: "12px", p: "12px 16px", borderRadius: "12px", mb: "20px", bg: "var(--td-amber-soft)", color: "var(--td-amber)", "&[data-kind=banned]": { bg: "var(--td-red-soft)", color: "var(--td-red)" }, "&[data-kind=deactivated]": { bg: "var(--td-hover)", color: "var(--td-ink-2)" } });
const chip = css({ display: "inline-flex", h: "26px", px: "10px", alignItems: "center", borderRadius: "999px", bg: "var(--td-hover)", textStyle: "meta", fontWeight: 500 });
const statBox = css({ p: "14px 16px", borderRadius: "10px", bg: "var(--td-surface-2)", border: "1px solid var(--td-line)" });
const statNum = css({ textStyle: "title", fontWeight: 600, fontVariantNumeric: "tabular-nums", mt: "2px" });
const prose = css({ textStyle: "ui", color: "var(--td-ink-2)", "& p": { margin: "0 0 8px" }, "& ul, & ol": { paddingLeft: "18px", margin: "0 0 8px" } });
const docTile = css({
  display: "block", position: "relative", aspectRatio: "1.6", borderRadius: "12px", overflow: "hidden", bg: "var(--td-hover)", borderWidth: "1px", borderStyle: "solid", borderColor: "var(--td-line)",
  "& img": { w: "100%", h: "100%", objectFit: "cover", display: "block" },
  "& span": { position: "absolute", left: "10px", bottom: "10px", px: "8px", h: "22px", display: "inline-flex", alignItems: "center", gap: "5px", borderRadius: "999px", bg: "rgba(21,23,28,0.72)", color: "#fff", textStyle: "micro", fontWeight: 600 },
});

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return <div className={statBox}><p className={text({ size: "meta", tone: 2 })}>{label}</p><p className={statNum}>{value}</p></div>;
}

export default function PersonDetailPage({ id }: { id: number }) {
  const toast = useToast();
  const user = useUser(id);
  const p = user.data;
  const [tab, setTab] = useState<"profile" | "verification" | "orders" | "transactions">("profile");
  const [ordersPage, setOrdersPage] = useState(1);
  const [txnPage, setTxnPage] = useState(1);
  // Each list loads when its tab is first opened.
  const orders = useOrders({ user: id, page: ordersPage }, tab === "orders");
  const txns = useTransactions("", txnPage, tab === "transactions", id);
  const [modal, setModal] = useState<"email" | "suspend" | "ban" | null>(null);
  const [reason, setReason] = useState("");
  // Suspend / ban options (13.3): length counted from the lock-out, and whether open orders get finished first.
  const [days, setDays] = useState("7");
  const [blockNow, setBlockNow] = useState(false);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [kycReason, setKycReason] = useState("");
  const [kycRejecting, setKycRejecting] = useState(false);

  const invalidate = [["admin", "user", String(id)]];
  const suspend = useAdminAction(({ r, d, now }: { r: string; d: number | null; now: boolean }) => api.suspendAdminUser(id, r, d, now), { invalidate });
  const unsuspend = useAdminAction<void>(() => api.unsuspendAdminUser(id), { invalidate });
  const ban = useAdminAction(({ r, now }: { r: string; now: boolean }) => api.banAdminUser(id, r, now), { invalidate });
  const unban = useAdminAction<void>(() => api.unbanAdminUser(id), { invalidate });
  const lock = useAdminAction<void>(() => api.lockAdminUser(id), { invalidate });
  const email = useAdminAction(({ s, m }: { s: string; m: string }) => api.sendAdminUserEmail(id, s, m), { invalidate });
  const approveKyc = useAdminAction((kycId: number) => api.approveKyc(kycId), { invalidate });
  const rejectKyc = useAdminAction(({ kycId, note }: { kycId: number; note: string }) => api.rejectKyc(kycId, note), { invalidate });
  const busy = suspend.isPending || unsuspend.isPending || ban.isPending || unban.isPending || lock.isPending || email.isPending || approveKyc.isPending || rejectKyc.isPending;

  if (user.isLoading) return <div className={page}><Loading tall /></div>;
  if (user.isError || !p) {
    return (
      <div className={page}>
        <Link href="/admin/people" className={back}><ArrowLeft size={14} /> People</Link>
        <Panel><ErrorState title="Person not found" body="They may have been removed, or the link is wrong." onRetry={() => user.refetch()} /></Panel>
      </div>
    );
  }

  const status = accountState(p.account_status);
  const statusReason = status === "banned" ? p.account_status.ban_reason : status === "suspended" ? p.account_status.suspension_reason : null;
  const fp = p.freelancer_profile;
  const cp = p.client_profile;
  const kyc = p.kyc;
  const k = kycState(kyc?.status ?? (p.is_verified_id ? "approved" : null));
  const roles = [p.is_freelancer ? "Freelancer" : null, p.is_client ? "Client" : null].filter(Boolean) as string[];
  const showVerification = p.is_freelancer || !!kyc;

  const restriction = p.account_status.restriction ?? null;
  const openOrders = p.account_status.open_orders ?? [];
  const close = () => { setModal(null); setReason(""); setSubject(""); setBody(""); setDays("7"); setBlockNow(false); };
  const guard = async (fn: () => Promise<unknown>, ok: string) => {
    try { await fn(); toast(ok); return true; } catch (err) { toast(errorMessage(err), "error"); return false; }
  };
  const doSuspend = async () => { if (await guard(() => suspend.mutateAsync({ r: reason.trim(), d: days ? Number(days) : null, now: blockNow }), `${p.name} suspended.`)) close(); };
  const doBan = async () => { if (await guard(() => ban.mutateAsync({ r: reason.trim(), now: blockNow }), `${p.name} banned.`)) close(); };
  const doLock = () => guard(() => lock.mutateAsync(), `${p.name} is locked out now.`);
  const doReinstate = () => guard(() => (status === "banned" ? unban.mutateAsync() : unsuspend.mutateAsync()), `${p.name} is active again.`);
  const doEmail = async () => { if (await guard(() => email.mutateAsync({ s: subject.trim(), m: body.trim() }), `Email sent to ${p.email}.`)) close(); };

  return (
    <div className={page}>
      <Link href="/admin/people" className={back}><ArrowLeft size={14} /> People</Link>

      <header className={cx(row({ between: true, top: true, gap: 4 }), css({ mb: "20px" }))}>
        <div className={row({ gap: 4, top: true })}>
          <Avatar name={p.name} size="xl" seed={p.id} src={p.avatar_url} />
          <div className={stack({ gap: 2 })}>
            <div className={row({ gap: 3 })}>
              <h1 className={text({ size: "heading", weight: 600 })}>{p.name}</h1>
              <Pill tone={accountPill(p.account_status).tone} dot>{accountPill(p.account_status).label}</Pill>
              {showVerification ? <Pill tone={kycLabel[k].tone}>{kycLabel[k].label}</Pill> : null}
            </div>
            <p className={text({ tone: 2 })}>{roles.join(" and ") || "No role yet"}{fp?.tagline ? ` · ${fp.tagline}` : cp?.company_name ? ` · ${cp.company_name}` : ""}</p>
            <div className={cx(row({ gap: 4, wrap: true }), text({ size: "meta", tone: 3 }))}>
              {p.email ? <span>{p.email}</span> : null}{p.telephone ? <span>{p.telephone}</span> : null}{p.location ? <span className={row({ gap: 1 })}><MapPin size={12} /> {p.location}</span> : null}
              <span>Joined {shortDate(p.created_at)}</span><span>Active {p.last_active_at ? ago(p.last_active_at) : "never"}</span>
            </div>
          </div>
        </div>
        <div className={row({ gap: 2 })}>
          <Btn onClick={() => setModal("email")} disabled={busy || !p.email}><Mail size={15} /> Email</Btn>
          {status === "active" ? <><Btn onClick={() => setModal("suspend")} disabled={busy}><PauseCircle size={15} /> Suspend</Btn><Btn variant="dangerSoft" onClick={() => setModal("ban")} disabled={busy}><Ban size={15} /> Ban</Btn></> : <Btn variant="primary" onClick={doReinstate} disabled={busy}><PlayCircle size={15} /> {busy ? "Working…" : status === "banned" ? "Unban" : "Reinstate"}</Btn>}
        </div>
      </header>

      {status === "active" && p.account_status.deactivated_at ? (
        <div className={banner} data-kind="deactivated">
          <PauseCircle size={16} />
          <div>
            <p className={text({ weight: 600, size: "meta" })}>{`Deactivated by the user ${ago(p.account_status.deactivated_at)}. Hidden from the marketplace; signing in again within 30 days brings the account back.`}</p>
            {p.account_status.deactivation_reason ? <p className={text({ size: "meta" })}>{`Reason: ${p.account_status.deactivation_reason}`}</p> : null}
          </div>
        </div>
      ) : null}

      {status !== "active" ? (
        <div className={banner} data-kind={status}>
          {status === "banned" ? <Ban size={16} /> : <PauseCircle size={16} />}
          <div className={css({ flex: 1 })}>
            <p className={text({ weight: 600, size: "meta" })}>{restrictionSentence(status, restriction, openOrders.length, status === "banned" ? p.account_status.banned_at : p.account_status.suspended_at)}</p>
            {statusReason ? <p className={text({ size: "meta" })}>{statusReason}</p> : null}
          </div>
          {restriction?.stage === "finishing" ? <Btn size="sm" variant="dangerSoft" onClick={doLock} disabled={busy}>{lock.isPending ? "Blocking…" : "Block now"}</Btn> : null}
        </div>
      ) : null}

      <div className={cx(grid({ cols: "main" }), css({ gap: "20px", alignItems: "start" }))}>
        <div className={stack({ gap: 4 })}>
          <Tabs value={tab} onChange={setTab} items={[{ value: "profile", label: "Profile" }, { value: "orders", label: "Orders" }, { value: "transactions", label: "Transactions" }, ...(showVerification ? [{ value: "verification" as const, label: "Verification" }] : [])]} />

          {tab === "profile" ? (
            <>
              {fp ? (
                <Panel>
                  <PanelHead title="Freelancer profile" meta={fp.level} />
                  <div className={cx(stack({ gap: 4 }), css({ p: "20px" }))}>
                    <div className={grid({ cols: 4 })}>
                      <Stat label="Rating" value={<span className={row({ gap: 1 })}><Star size={16} /> {fp.rating != null ? fp.rating.toFixed(1) : "—"} <span className={text({ size: "meta", tone: 3, weight: 400 })}>({fp.rating_count})</span></span>} />
                      <Stat label="Completed orders" value={fp.completed_orders} />
                      <Stat label="Services" value={p.activity.services ?? 0} />
                      <Stat label={MONEY.totalEarnings} value={money(p.activity.total_earned ?? 0)} />
                    </div>
                    <dl className={kvList}>
                      <dt>Tagline</dt><dd>{fp.tagline ?? "—"}</dd>
                      <dt>Location</dt><dd>{fp.location ?? "—"}</dd>
                      <dt>Skills</dt><dd>{fp.skills.length ? <span className={row({ gap: 1, wrap: true })}>{fp.skills.map((s) => <span key={s} className={chip}>{s}</span>)}</span> : "—"}</dd>
                      <dt>Languages</dt><dd>{fp.languages.length ? fp.languages.map((l) => `${l.name} (${l.proficiency})`).join(", ") : "—"}</dd>
                      <dt>About</dt><dd>{fp.about ? <RichTextDisplay value={fp.about} className={prose} /> : <span className={text({ tone: 3 })}>Nothing written yet.</span>}</dd>
                    </dl>
                  </div>
                </Panel>
              ) : null}
              {cp ? (
                <Panel>
                  <PanelHead title="Client profile" />
                  <div className={cx(stack({ gap: 4 }), css({ p: "20px" }))}>
                    <div className={grid({ cols: 4 })}>
                      <Stat label="Orders placed" value={p.activity.orders_placed ?? 0} />
                      <Stat label="Completed" value={p.activity.orders_completed_as_client ?? 0} />
                      <Stat label="Job posts" value={p.activity.job_posts ?? 0} />
                      <Stat label={MONEY.totalSpent} value={money(p.activity.total_spent ?? 0)} />
                    </div>
                    <dl className={kvList}>
                      <dt>Company</dt><dd>{cp.company_name ?? "—"}</dd>
                      <dt>Industry</dt><dd>{cp.industry ?? "—"}</dd>
                      <dt>Website</dt><dd>{cp.website ? <a href={cp.website} target="_blank" rel="noreferrer" className={cx(text({ tone: "accent", weight: 500 }), row({ gap: 1 }))}>{cp.website} <ExternalLink size={12} /></a> : "—"}</dd>
                      <dt>Location</dt><dd>{cp.location ?? "—"}</dd>
                      <dt>About</dt><dd>{cp.about ? <span className={css({ whiteSpace: "pre-wrap" })}>{cp.about}</span> : <span className={text({ tone: 3 })}>Nothing written yet.</span>}</dd>
                    </dl>
                  </div>
                </Panel>
              ) : null}
              {!fp && !cp ? <Panel><div className={cx(text({ size: "meta", tone: 3 }), css({ p: "20px" }))}>This account hasn&apos;t set up a profile yet.</div></Panel> : null}
            </>
          ) : null}

          {tab === "orders" ? (
            <Panel>
              {orders.isLoading ? <Loading /> : orders.isError ? <ErrorState onRetry={() => orders.refetch()} /> : (orders.data?.data.length ?? 0) === 0 ? <EmptyState icon={<ClipboardList size={20} />} title="No orders yet" body="Orders they place or work on appear here." /> : <OrdersTable rows={orders.data?.data ?? []} viewerId={id} />}
              <Pager meta={orders.data?.meta} onPage={setOrdersPage} noun="orders" />
            </Panel>
          ) : null}

          {tab === "transactions" ? (
            <Panel>
              {txns.isLoading ? <Loading /> : txns.isError ? <ErrorState onRetry={() => txns.refetch()} /> : (txns.data?.data.data.length ?? 0) === 0 ? <EmptyState icon={<Wallet size={20} />} title="No transactions yet" body="Top-ups, payments, earnings and payouts on their wallet appear here." /> : (
                <table className={table}>
                  <thead><tr><th>When</th><th>Description</th><th>Type</th><th className="num">Amount</th><th>Status</th></tr></thead>
                  <tbody>
                    {(txns.data?.data.data ?? []).map((t) => (
                      <tr key={t.id}>
                        <td className={css({ whiteSpace: "nowrap" })}><p className={text({ weight: 500 })}>{dateTime(t.created_at)}</p><p className={text({ size: "micro", tone: 3, mono: true })}>{txnRef(t)}{t.order_id ? <> · <Link href={`/admin/orders/${t.order_id}`} className={css({ _hover: { textDecoration: "underline" } })}>{orderRef(t.order_id)}</Link></> : null}</p></td>
                        <td><span className={text({ tone: 2 })}>{t.description}</span>{t.metadata?.reference ? <p className={text({ size: "micro", tone: 3, mono: true })}>Ref {t.metadata.reference}</p> : null}</td>
                        <td><Pill tone={txnMeta(t.type).tone}>{txnMeta(t.type).label}</Pill></td>
                        <td className="num"><span className={css({ fontVariantNumeric: "tabular-nums", fontWeight: 600 })}>{money(t.amount)}</span></td>
                        <td><Pill tone={t.status === "completed" ? "green" : t.status === "pending" ? "amber" : "neutral"}>{t.status === "completed" ? "Completed" : t.status === "pending" ? "Pending" : "Cancelled"}</Pill></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <Pager meta={txns.data?.data.meta} onPage={setTxnPage} noun="transactions" />
            </Panel>
          ) : null}

          {tab === "verification" ? (
            <Panel>
              <PanelHead title="Identity verification" meta={kyc ? kyc.document_type ?? "Document" : "nothing submitted"} />
              {!kyc ? <div className={cx(text({ size: "meta", tone: 3 }), css({ p: "20px" }))}>{"They haven't uploaded a document yet."}</div> : (
                <div className={cx(stack({ gap: 4 }), css({ p: "20px" }))}>
                  <div className={row({ gap: 2 })}>
                    <Pill tone={kyc.status === "approved" ? "green" : kyc.status === "rejected" ? "red" : "amber"} dot>{kyc.status === "approved" ? "Approved" : kyc.status === "rejected" ? "Rejected" : "Awaiting review"}</Pill>
                    <span className={text({ size: "meta", tone: 3 })}>submitted {ago(kyc.submitted_at)}{kyc.reviewed_at ? ` · reviewed ${ago(kyc.reviewed_at)}${kyc.reviewer ? ` by ${kyc.reviewer}` : ""}` : ""}</span>
                  </div>
                  {kyc.admin_note ? <div className={cx(text({ size: "meta" }), css({ p: "12px", bg: "var(--td-red-soft)", color: "var(--td-red)", borderRadius: "10px" }))}>{kyc.admin_note}</div> : null}
                  {kyc.documents.length ? (
                    <div className={css({ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "10px" })}>
                      {kyc.documents.map((d) => (
                        <a key={d.url} href={d.url} target="_blank" rel="noreferrer" className={docTile} title="Open full size">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={d.url} alt={d.label} />
                          <span>{d.label} <ExternalLink size={11} /></span>
                        </a>
                      ))}
                    </div>
                  ) : <p className={text({ size: "meta", tone: 3 })}>No documents on file.</p>}
                  {kyc.status === "pending" ? (
                    <div className={stack({ gap: 3 })}>
                      {kycRejecting ? <Field label="Reason for rejecting" hint="They see this message and can submit again."><Textarea autoFocus value={kycReason} onChange={(e) => setKycReason(e.target.value)} /></Field> : null}
                      <div className={row({ gap: 2 })}>
                        {kycRejecting ? <><Btn variant="ghost" disabled={busy} onClick={() => { setKycRejecting(false); setKycReason(""); }}>Back</Btn><Btn variant="danger" disabled={!kycReason.trim() || busy} onClick={async () => { if (await guard(() => rejectKyc.mutateAsync({ kycId: kyc.id, note: kycReason.trim() }), "Verification rejected.")) { setKycRejecting(false); setKycReason(""); } }}>Reject</Btn></>
                          : <><Btn variant="dangerSoft" disabled={busy} onClick={() => setKycRejecting(true)}>Reject…</Btn><Btn variant="success" disabled={busy} onClick={() => guard(() => approveKyc.mutateAsync(kyc.id), `${p.name} is now verified.`)}><Check size={15} /> Approve</Btn></>}
                      </div>
                    </div>
                  ) : null}
                </div>
              )}
            </Panel>
          ) : null}
        </div>

        <div className={stack({ gap: 4 })}>
          <Panel>
            <PanelHead title="Wallet" meta="what they hold now" />
            <div className={css({ p: "16px" })}>
              <dl className={kvList}>
                <dt>{MONEY.availableBalance}</dt><dd className={text({ mono: true, weight: 600 })}>{money(p.wallet.available_balance)}</dd>
                {p.is_client ? <><dt>{MONEY.committedToOrders}</dt><dd className={text({ mono: true })}>{money(p.wallet.committed_to_orders)}</dd></> : null}
                {p.is_freelancer ? <><dt>{MONEY.pendingEarnings}</dt><dd className={text({ mono: true })}>{money(p.wallet.pending_earnings)}</dd></> : null}
              </dl>
            </div>
          </Panel>
          <Panel>
            <PanelHead title="Account" />
            <div className={css({ p: "16px" })}>
              <dl className={kvList}>
                <dt>User ID</dt><dd className={text({ mono: true })}>#{p.id}</dd>
                <dt>Email</dt><dd>{p.email ? <>{p.email} {p.email_verified_at ? <Pill tone="green" outline>verified</Pill> : <Pill tone="amber" outline>unverified</Pill>}</> : "—"}</dd>
                <dt>Phone</dt><dd>{p.telephone ? <>{p.telephone} {p.is_verified_phone ? <Pill tone="green" outline>verified</Pill> : <Pill tone="amber" outline>unverified</Pill>}</> : "—"}</dd>
                <dt>Roles</dt><dd>{roles.join(", ") || "—"}</dd>
                <dt>Joined</dt><dd>{longDate(p.created_at)}</dd>
                <dt>Last active</dt><dd>{p.last_active_at ? dateTime(p.last_active_at) : "Never"}</dd>
              </dl>
            </div>
          </Panel>
        </div>
      </div>

      <Modal open={modal === "email"} onClose={close} title={`Email ${p.name}`} description={`Sent from the KickAir admin address to ${p.email}.`}
        footer={<><Btn variant="ghost" onClick={close}>Cancel</Btn><Btn variant="primary" disabled={!subject.trim() || !body.trim() || busy} onClick={doEmail}><Mail size={14} /> {email.isPending ? "Sending…" : "Send"}</Btn></>}>
        <div className={stack({ gap: 3 })}>
          <Field label="Subject"><Input autoFocus value={subject} onChange={(e) => setSubject(e.target.value)} /></Field>
          <Field label="Message"><Textarea value={body} onChange={(e) => setBody(e.target.value)} className={css({ minH: "140px" })} /></Field>
        </div>
      </Modal>
      <Modal open={modal === "suspend"} onClose={close} title={`Suspend ${p.name}`} description="Their profile and services leave the marketplace at once, and orders nobody accepted yet are declined and refunded." size="sm"
        footer={<><Btn variant="ghost" onClick={close}>Cancel</Btn><Btn variant="primary" disabled={!reason.trim() || busy} onClick={doSuspend}>{suspend.isPending ? "Suspending…" : "Suspend"}</Btn></>}>
        <div className={stack({ gap: 3 })}>
          <Field label="Reason" hint="They see this on their screen and in the email."><Textarea autoFocus value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
          <Field label="How long" hint="Counted from when they're locked out.">
            <Select value={days} onChange={(e) => setDays(e.target.value)}>
              <option value="1">1 day</option>
              <option value="3">3 days</option>
              <option value="7">7 days</option>
              <option value="30">30 days</option>
              <option value="">Until I reinstate them</option>
            </Select>
          </Field>
          <OpenOrdersChoice orders={openOrders} blockNow={blockNow} onChange={setBlockNow} />
        </div>
      </Modal>
      <Modal open={modal === "ban"} onClose={close} title={`Ban ${p.name}`} description="Their profile and services leave the marketplace at once, and orders nobody accepted yet are declined and refunded. Once they're locked out they can only withdraw their money, all at once. This can be undone." size="sm"
        footer={<><Btn variant="ghost" onClick={close}>Cancel</Btn><Btn variant="danger" disabled={!reason.trim() || busy} onClick={doBan}>{ban.isPending ? "Banning…" : "Ban account"}</Btn></>}>
        <div className={stack({ gap: 3 })}>
          <Field label="Reason" hint="They see this on their screen and in the email."><Textarea autoFocus value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
          <OpenOrdersChoice orders={openOrders} blockNow={blockNow} onChange={setBlockNow} />
        </div>
      </Modal>
    </div>
  );
}

type Restriction = NonNullable<AdminAccountStatus["restriction"]>;
type OpenOrder = NonNullable<AdminAccountStatus["open_orders"]>[number];

const ORDER_STATUS: Record<string, string> = { pending: "waiting to be accepted", active: "in progress", late: "late", delivered: "delivered", revision_requested: "changes requested", disputed: "in dispute" };

/** The banner line for a suspended or banned person, by stage (13.3). */
function restrictionSentence(status: string, r: Restriction | null, openCount: number, since: string | null): string {
  const when = since ? ` ${ago(since)}` : "";
  const orders = `${openCount} open ${openCount === 1 ? "order" : "orders"}`;
  if (status === "banned") {
    return r?.stage === "finishing"
      ? `Banned${when}. Finishing ${orders}: they can work on those and nothing else, then they're signed out for good.`
      : `Banned${when}. They can sign in only to withdraw their money, all at once. After that, not at all.`;
  }
  if (r?.stage === "finishing") {
    return `Suspended${when}. Finishing ${orders}: they can work on those and nothing else. Then they're signed out ${r.days ? `for ${r.days} ${r.days === 1 ? "day" : "days"}` : "until reinstated"}.`;
  }
  return r?.ends_at
    ? `Suspended until ${dateTime(r.ends_at)}. They can sign in only to see the countdown and withdraw their money.`
    : `Suspended until reinstated. They can sign in only to withdraw their money.`;
}

/** In the Suspend and Ban windows: the open orders, and whether they get finished first. */
function OpenOrdersChoice({ orders, blockNow, onChange }: { orders: OpenOrder[]; blockNow: boolean; onChange: (v: boolean) => void }) {
  if (orders.length === 0) {
    return <p className={text({ size: "meta", tone: 2 })}>No open orders, so they&apos;re locked out straight away.</p>;
  }
  return (
    <>
      <div className={stack({ gap: 1 })}>
        <p className={text({ size: "meta", weight: 600 })}>{`${orders.length} open ${orders.length === 1 ? "order" : "orders"}`}</p>
        {orders.map((o) => (
          <p key={o.id} className={text({ size: "meta", tone: 2 })}>
            <Link href={`/admin/orders/${o.id}`} className={css({ fontWeight: 500 })}>{orderRef(o.id)}</Link>
            {` · ${o.title ?? "Untitled"} · ${ORDER_STATUS[o.status] ?? o.status} · they're the ${o.role}`}
          </p>
        ))}
      </div>
      <Field label="Their open orders" hint={blockNow ? "For scams, threats or fraud. The other person sees a notice and can open a dispute." : "They can only work on these orders. When the last one ends, they're locked out."}>
        <Select value={blockNow ? "now" : "finish"} onChange={(e) => onChange(e.target.value === "now")}>
          <option value="finish">Let them finish these orders</option>
          <option value="now">Block now</option>
        </Select>
      </Field>
    </>
  );
}

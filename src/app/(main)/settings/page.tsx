"use client";

import { NAME_MAX } from "@/lib/limits";
import * as React from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Info,
  Monitor,
  ShieldCheck,
  Smartphone,
  Upload,
} from "lucide-react";
import { css, cva } from "styled-system/css";
import { Alert, Avatar, RadioGroup, Spinner, alert, toast } from "@/components/ds";
import { BareModal } from "@/components/ds/BareModal";
import { useAuth } from "@/components/context/AuthContext";
import { api } from "@/lib/api";
import { toE164Kh } from "@/lib/phone";
import { useRouter } from "next/navigation";
import { TextInput, TextArea, PasswordInput, PhoneInput, OtpInput } from "@/components/ui/inputs";
import { TelegramLinkSteps } from "@/components/auth/TelegramLinkSteps";

// ─── Style tokens ──────────────────────────────────────────────────────────────

const sectionCss = css({
  backgroundColor: "#FFFFFF",
  borderWidth: "1px",
  borderStyle: "solid",
  borderColor: "rgba(15, 23, 42, 0.08)",
  borderRadius: "14px",
  p: { base: "24px", sm: "28px 32px" },
  boxSizing: "border-box",
});

const fieldLabelCss = css({
  textStyle: "meta",
  fontWeight: 500,
  color: "#334155",
  display: "block",
});

/**
 * The three Button looks this page used (`primaryBtnSx`, `secondaryBtnSx`,
 * `ghostBtnSx`) plus the danger flavours, on the old base metrics
 * (min-width 64px) and disabled palette.
 */
const btn = cva({
  base: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    boxSizing: "border-box",
    minW: "64px",
    cursor: "pointer",
    userSelect: "none",
    textDecoration: "none",
    transition: "background-color .15s, border-color .15s, color .15s",
    _focusVisible: { outline: "none", boxShadow: "focusRing" },
    "& svg": { display: "block" },
  },
  variants: {
    tone: {
      primary: {
        textStyle: "ui",
        fontWeight: 600,
        borderRadius: "8px",
        h: "38px",
        px: "16px",
        border: "none",
        boxShadow: "none",
        backgroundColor: "#0F172A",
        color: "#FFFFFF",
        _hover: { backgroundColor: "#1E293B", boxShadow: "none" },
        _disabled: {
          backgroundColor: "rgba(0, 0, 0, 0.12)",
          color: "rgba(0, 0, 0, 0.26)",
          cursor: "default",
          pointerEvents: "none",
        },
      },
      secondary: {
        textStyle: "ui",
        fontWeight: 600,
        borderRadius: "8px",
        h: "38px",
        px: "16px",
        backgroundColor: "#FFFFFF",
        color: "#0F172A",
        borderWidth: "1px",
        borderStyle: "solid",
        borderColor: "#E2E8F0",
        _hover: { backgroundColor: "#F1F5F9", borderColor: "#CBD5E1" },
        _disabled: {
          color: "rgba(0, 0, 0, 0.26)",
          borderColor: "rgba(0, 0, 0, 0.12)",
          backgroundColor: "#FFFFFF",
          cursor: "default",
          pointerEvents: "none",
        },
      },
      // Same look, but it rendered as a *text* button (no `variant="outlined"`),
      // so the borderColor from the sx never drew a border.
      secondaryFlat: {
        textStyle: "ui",
        fontWeight: 600,
        borderRadius: "8px",
        h: "38px",
        px: "16px",
        backgroundColor: "#FFFFFF",
        color: "#0F172A",
        border: "none",
        _hover: { backgroundColor: "#F1F5F9" },
        _disabled: { color: "rgba(0, 0, 0, 0.26)", cursor: "default", pointerEvents: "none" },
      },
      ghost: {
        textStyle: "ui",
        fontWeight: 500,
        color: "ink2",
        borderRadius: "8px",
        px: "12px",
        py: "4px",
        border: "none",
        backgroundColor: "transparent",
        _hover: { backgroundColor: "#F1F5F9", color: "ink" },
        _disabled: { color: "rgba(0, 0, 0, 0.26)", cursor: "default", pointerEvents: "none" },
      },
      ghostDanger: {
        textStyle: "ui",
        fontWeight: 500,
        color: "#DC2626",
        borderRadius: "8px",
        px: "12px",
        py: "4px",
        border: "none",
        backgroundColor: "transparent",
        _hover: { backgroundColor: "#FEF2F2", color: "#DC2626" },
        _disabled: { color: "rgba(0, 0, 0, 0.26)", cursor: "default", pointerEvents: "none" },
      },
      dangerOutline: {
        textStyle: "ui",
        fontWeight: 600,
        borderRadius: "8px",
        h: "38px",
        px: "16px",
        color: "#DC2626",
        backgroundColor: "transparent",
        borderWidth: "1px",
        borderStyle: "solid",
        borderColor: "rgba(220, 38, 38, 0.3)",
        _hover: { backgroundColor: "#FEF2F2", borderColor: "#DC2626" },
      },
      dangerSolid: {
        textStyle: "ui",
        fontWeight: 600,
        borderRadius: "8px",
        h: "38px",
        px: "16px",
        border: "none",
        boxShadow: "none",
        backgroundColor: "#DC2626",
        color: "#FFFFFF",
        _hover: { backgroundColor: "#B91C1C", boxShadow: "none" },
        _disabled: {
          backgroundColor: "rgba(220, 38, 38, 0.35)",
          cursor: "not-allowed",
          _hover: { backgroundColor: "rgba(220, 38, 38, 0.35)" },
        },
      },
    },
    grow: { true: { flex: 1 } },
    wide: { true: { minW: "100px", flexShrink: 0 } },
    nowrap: { true: { whiteSpace: "nowrap" } },
  },
  defaultVariants: { tone: "primary" },
});

// Button start-icon metrics for a small button.
const btnStartIcon = css({ ml: "-2px", mr: "8px", flexShrink: 0 });
const btnEndIcon = css({ ml: "8px", mr: "-2px", flexShrink: 0 });
const spinnerWhite = css({ color: "#FFFFFF" });
// The spinner colour is the accent.
const spinnerPrimary = css({ color: "#1976d2" });
const spinnerDanger = css({ color: "#DC2626" });

// ─── Sub-components ────────────────────────────────────────────────────────────

type StatusChipVariant = "success" | "warn" | "info" | "neutral" | "danger";

// Chip icon: the 6px dot sits 8px in and its -6px margin-right is cancelled
// by the label's 6px padding-left, so the dot touches the text.
const statusChip = cva({
  base: {
    display: "inline-flex",
    alignItems: "center",
    flexShrink: 0,
    boxSizing: "border-box",
    h: "22px",
    pl: "8px",
    pr: "6px",
    borderRadius: "999px",
    textStyle: "micro",
    fontWeight: 600,
    whiteSpace: "nowrap",
  },
  variants: {
    variant: {
      success: { backgroundColor: "#ECFDF5", color: "#047857" },
      warn: { backgroundColor: "#FFFBEB", color: "#B45309" },
      info: { backgroundColor: "#EFF6FF", color: "#1D4ED8" },
      neutral: { backgroundColor: "#F1F5F9", color: "#334155" },
      danger: { backgroundColor: "#FEF2F2", color: "#DC2626" },
    },
  },
  defaultVariants: { variant: "neutral" },
});
const statusDot = css({
  width: "6px",
  height: "6px",
  borderRadius: "50%",
  backgroundColor: "currentColor",
  flexShrink: 0,
});

function StatusChip({ label, variant }: { label: string; variant: StatusChipVariant }) {
  return (
    <span className={statusChip({ variant })}>
      <span className={statusDot} />
      {label}
    </span>
  );
}

const sectionHead = css({ mb: "20px" });
// `mb` on the <h2> / <p> never applied (globals.css zeroes those margins unlayered).
const sectionTitleCss = css({
  textStyle: "body",
  fontWeight: 600,
  color: "ink",
});
const sectionDescCss = css({ textStyle: "ui", color: "ink2" });

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={sectionCss}>
      <div className={sectionHead}>
        <h2 className={sectionTitleCss}>{title}</h2>
        {description && <p className={sectionDescCss}>{description}</p>}
      </div>
      {children}
    </section>
  );
}

type KycStatus = "not_submitted" | "pending" | "verified" | "rejected";

const kycCard = css({
  display: "flex",
  alignItems: "flex-start",
  gap: "16px",
  p: "20px",
  backgroundColor: "#F1F5F9",
  borderRadius: "10px",
});
const kycTile = css({
  width: "40px",
  height: "40px",
  boxSizing: "border-box",
  backgroundColor: "#FFFFFF",
  borderWidth: "1px",
  borderStyle: "solid",
  borderColor: "rgba(15, 23, 42, 0.08)",
  borderRadius: "10px",
  display: "grid",
  placeItems: "center",
  color: "ink",
  flexShrink: 0,
});
const kycBody = css({ flex: 1, minW: 0 });
const kycTitleRow = css({ display: "flex", alignItems: "center", gap: "8px", mb: "6px" });
const kycTitle = css({ textStyle: "body", fontWeight: 600 });
const kycText = css({ textStyle: "ui", color: "ink2", maxW: "480px", mb: "14px" });
// The old stack spacing was a margin-left on the <p>, which globals.css already killed.
const kycDoneRow = css({ display: "flex", alignItems: "center", color: "#047857" });
const kycDoneText = css({ textStyle: "ui", fontWeight: 600 });

function KycCard({ status, onSubmit }: { status: KycStatus; onSubmit: () => void }) {
  const config: Record<
    KycStatus,
    { label: string; variant: StatusChipVariant; cta: string; ctaVariant: "primary" | "secondary" | "done" }
  > = {
    not_submitted: { label: "Not submitted", variant: "neutral", cta: "Submit documents", ctaVariant: "primary" },
    pending: { label: "Pending review", variant: "info", cta: "View submission", ctaVariant: "secondary" },
    rejected: { label: "Rejected", variant: "danger", cta: "Resubmit documents", ctaVariant: "primary" },
    verified: { label: "Verified", variant: "success", cta: "Verified", ctaVariant: "done" },
  };
  const c = config[status];

  return (
    <div className={kycCard}>
      <div className={kycTile}>
        <ShieldCheck size={20} />
      </div>
      <div className={kycBody}>
        <div className={kycTitleRow}>
          <p className={kycTitle}>Identity verification</p>
          <StatusChip label={c.label} variant={c.variant} />
        </div>
        <p className={kycText}>
          Verified identity builds trust with clients and unlocks higher earning limits and faster payouts.
        </p>

        {c.ctaVariant === "done" ? (
          <div className={kycDoneRow}>
            <CheckCircle2 size={18} />
            <p className={kycDoneText}>Your identity is verified</p>
          </div>
        ) : (
          <button
            type="button"
            onClick={onSubmit}
            className={btn({ tone: c.ctaVariant === "primary" ? "primary" : "secondary" })}
          >
            {c.cta}
            {c.ctaVariant === "primary" && <ArrowRight size={14} className={btnEndIcon} />}
          </button>
        )}
      </div>
    </div>
  );
}

// ─── Page chrome ───────────────────────────────────────────────────────────────

const pageContainer = css({
  maxW: "900px",
  mx: "auto",
  w: "100%",
  px: { base: "16px", sm: "24px" },
  // `pb: 12` lost to `py` in the original sx — the rendered padding is symmetric.
  py: { base: "32px", sm: "56px" },
  boxSizing: "border-box",
});
const pageHeader = css({ mb: "40px" });
const pageKicker = css({ textStyle: "meta", fontWeight: 500, color: "ink2" });
const pageTitle = css({ textStyle: "stat", fontWeight: 700, color: "ink" });
const pageSub = css({ textStyle: "body", color: "ink2" });
const sectionsStack = css({ display: "flex", flexDirection: "column", gap: "20px" });
const fieldStack = css({ display: "flex", flexDirection: "column", gap: "16px" });

const bootLoading = css({ display: "flex", justifyContent: "center", alignItems: "center", minH: "60vh" });

const photoRow = css({ display: "flex", alignItems: "center", gap: "20px", flexWrap: "wrap" });
const avatarWrap = css({ position: "relative" });
const avatarStyle = {
  background: "linear-gradient(135deg, #1E293B, #0F172A)",
  color: "#FFF",
  textStyle: "stat",
  fontWeight: 600,
} as const;
const avatarBusy = css({
  position: "absolute",
  inset: 0,
  borderRadius: "50%",
  backgroundColor: "rgba(0,0,0,0.4)",
  display: "grid",
  placeItems: "center",
});
const photoSide = css({ flex: 1, minW: "200px" });
// The hidden <input> was a Stack child, so the stack spacing indented the first button by 8px.
const photoButtons = css({ display: "flex", gap: "8px", pl: "8px", mb: "6px" });
const hiddenInput = css({ display: "none" });
const photoHint = css({ textStyle: "meta", color: "ink2" });

const infoGrid = cva({
  base: { display: "grid", gap: "16px" },
  variants: { twoUp: { true: { gridTemplateColumns: { base: "1fr", sm: "1fr 1fr" } }, false: { gridTemplateColumns: "1fr" } } },
});
const labelRow = css({ display: "flex", alignItems: "center", gap: "8px", mb: "6px" });
const requiredMark = css({ color: "#DC2626" });
const hintRow = css({ display: "flex", alignItems: "flex-start", mt: "12px" });
const hintIcon = css({ color: "ink3", mt: "2px", flexShrink: 0 });
const hintText = css({ textStyle: "meta", color: "ink2" });
const alertSpaced = css({ mt: "12px" });
const actionsRight = css({ display: "flex", justifyContent: "flex-end", mt: "20px" });

const addEmailBlock = css({
  mt: "24px",
  pt: "24px",
  borderTopWidth: "1px",
  borderTopStyle: "solid",
  borderTopColor: "#F1F5F9",
});
const addEmailHead = css({ display: "flex", alignItems: "center", gap: "8px", mb: "4px" });
const addEmailTitle = css({ textStyle: "body", fontWeight: 600 });
const addEmailText = css({ textStyle: "ui", color: "ink2", maxW: "480px", mb: "14px" });
const stackRow = css({
  display: "flex",
  flexDirection: { base: "column", sm: "row" },
  alignItems: { base: "stretch", sm: "flex-start" },
  gap: "12px",
});
const stackRowCentered = css({
  display: "flex",
  flexDirection: { base: "column", sm: "row" },
  alignItems: { base: "stretch", sm: "center" },
  gap: "12px",
});
const flexOne = css({ flex: 1, minW: 0 });
const alertPhone = css({ mb: "16px" });

// The unverified-phone banner kept its own amber palette, so it overrides the ds tones.
const phoneWarning = css(alert.raw({ tone: "warning" }), {
  mt: "16px",
  px: "16px",
  py: "8px",
  gap: "12px",
  borderRadius: "8px",
  backgroundColor: "#FFFBEB",
  borderColor: "rgba(245, 158, 11, 0.25)",
  color: "#92400E",
  textStyle: "ui",
  "& > svg": { color: "#F59E0B", mt: "2px" },
});

const phoneWarningMsg = css({ flex: 1, minW: 0, py: "4px" });

const dialogPaper = css({
  // BareModal's panel radius is 16px; the old one was 14px.
  borderRadius: "14px !important",
  p: "8px",
  boxSizing: "border-box",
  color: "ink",
});
const dialogContent = css({ p: "20px 24px" });
const dialogTitle = css({ textStyle: "lead", fontWeight: 600 });
const dialogDesc = css({ textStyle: "ui", color: "ink2" });
const dialogActions = css({
  display: "flex",
  alignItems: "center",
  justifyContent: "flex-end",
  gap: "16px",
  px: "24px",
  pt: "8px",
  pb: "20px",
});
const dialogActionsTight = css({
  display: "flex",
  alignItems: "center",
  justifyContent: "flex-end",
  gap: "16px",
  px: "24px",
  pt: "8px",
  pb: "16px",
});
// The old stack spacing: the margin lands on every child but <p>, where globals.css kills it.
const dialogStack = css({ "& > * + *": { mt: "12px" } });
const deactivateHead = css({ display: "flex", alignItems: "flex-start", gap: "14px" });
const deactivateIcon = css({
  flexShrink: 0,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  w: "40px",
  h: "40px",
  borderRadius: "pill",
  bg: "#FEF2F2",
  color: "#DC2626",
});
const deactivateSection = css({ mt: "20px", display: "flex", flexDirection: "column", gap: "10px" });
const deactivateLabel = css({ textStyle: "ui", fontWeight: 600, color: "heading" });
const deactivateOptions = css({ display: "flex", flexDirection: "column", gap: "8px" });
const deactivateOption = css({
  border: "1px solid",
  borderColor: "border",
  borderRadius: "10px",
  px: "14px",
  py: "11px",
  transition: "border-color .12s, background-color .12s",
  _hover: { borderColor: "borderStrong" },
  "&[data-state=checked]": { borderColor: "heading", bg: "canvas" },
});
const deactivateDivider = css({ mt: "20px", pt: "20px", display: "flex", flexDirection: "column", gap: "10px", borderTopWidth: "1px", borderTopStyle: "solid", borderTopColor: "border" });
const deactivateWordChip = css({
  fontWeight: 700,
  color: "#DC2626",
  bg: "#FEF2F2",
  borderRadius: "4px",
  px: "5px",
  py: "1px",
});
const dialogPhoneRow = css({ display: "flex", alignItems: "flex-start", gap: "8px" });
const otpHint = css({ textStyle: "ui", color: "ink2" });

const sessionsEmpty = css({ textStyle: "ui", color: "ink2" });
const sessionsLoadingWrap = css({ display: "flex", justifyContent: "center", py: "24px" });
const sessionDivider = css({ height: "1px", backgroundColor: "#F1F5F9" });
const sessionRow = css({
  display: "flex",
  alignItems: "center",
  gap: "14px",
  py: "14px",
  "&:first-of-type": { pt: 0 },
  "&:last-of-type": { pb: 0 },
});
const sessionIcon = css({
  width: "36px",
  height: "36px",
  backgroundColor: "#F1F5F9",
  borderRadius: "8px",
  display: "grid",
  placeItems: "center",
  color: "ink",
  flexShrink: 0,
});
const sessionBody = css({ flex: 1, minW: 0 });
const sessionNameRow = css({ display: "flex", alignItems: "center", gap: "8px", mb: "2px" });
const sessionName = css({ textStyle: "body", fontWeight: 500 });
const sessionMeta = css({ textStyle: "meta", color: "ink2" });
const signOutRow = css({ display: "flex", justifyContent: "flex-end", mt: "16px" });

const dangerBox = css({
  backgroundColor: "#FFFFFF",
  borderWidth: "1px",
  borderStyle: "solid",
  borderColor: "rgba(220, 38, 38, 0.2)",
  borderRadius: "14px",
  p: { base: "24px", sm: "24px 28px" },
  display: "flex",
  flexDirection: { base: "column", sm: "row" },
  alignItems: { base: "stretch", sm: "flex-start" },
  justifyContent: "space-between",
  gap: "16px",
  boxSizing: "border-box",
});
const dangerTitle = css({ textStyle: "body", fontWeight: 600, color: "#DC2626", mb: "4px" });
const dangerText = css({ textStyle: "ui", color: "ink2", maxW: "460px" });

// ─── Main page ─────────────────────────────────────────────────────────────────

type Session = {
  id: number;
  name: string;
  last_used_at: string | null;
  created_at: string;
  current: boolean;
};

/** Reasons offered when deactivating; "other" opens a text box and is saved as "Other: …". */
const DEACTIVATE_REASONS = [
  { value: "Taking a break", label: "Taking a break" },
  { value: "Not getting enough work or clients", label: "Not getting enough work or clients" },
  { value: "Couldn't find what I needed", label: "Couldn't find what I needed" },
  { value: "Privacy concerns", label: "Privacy concerns" },
  { value: "other", label: "Other" },
];

export default function SettingsPage() {
  const { user, setUser } = useAuth();
  const router = useRouter();
  const avatarInputRef = React.useRef<HTMLInputElement>(null);

  // Personal info
  const [name, setName] = React.useState(user?.name ?? "");
  const [email, setEmail] = React.useState(user?.email ?? "");
  const [savingProfile, setSavingProfile] = React.useState(false);
  const [addingEmail, setAddingEmail] = React.useState(false);
  const [addEmailError, setAddEmailError] = React.useState<string | null>(null);
  const [profileMsg, setProfileMsg] = React.useState<{ type: "success" | "error"; text: string } | null>(null);

  // Avatar — a photo picked or removed here is only a preview until Save changes.
  const [pendingAvatar, setPendingAvatar] = React.useState<{ file: File; url: string } | null>(null);
  const [pendingAvatarRemove, setPendingAvatarRemove] = React.useState(false);
  const photoChanged = pendingAvatar !== null || pendingAvatarRemove;
  const [savingAvatar, setSavingAvatar] = React.useState(false);
  const [avatarError, setAvatarError] = React.useState<string | null>(null);
  React.useEffect(() => () => {
    if (pendingAvatar) URL.revokeObjectURL(pendingAvatar.url);
  }, [pendingAvatar]);

  // Phone
  const phone = user?.telephone ?? "";
  const phoneVerified = user?.is_verified_phone ?? false;
  const [phoneDialogOpen, setPhoneDialogOpen] = React.useState(false);
  const [newPhone, setNewPhone] = React.useState(""); // local digits — +855 prefix comes from PhoneInput
  const [phoneOtpSent, setPhoneOtpSent] = React.useState(false);
  // Set when the number is not linked to the Telegram bot yet (see PhoneOtpDelivery).
  const [phoneBotUrl, setPhoneBotUrl] = React.useState<string | null>(null);
  const [phoneCode, setPhoneCode] = React.useState("");
  const [sendingPhoneOtp, setSendingPhoneOtp] = React.useState(false);
  const [savingPhone, setSavingPhone] = React.useState(false);
  const [phoneMsg, setPhoneMsg] = React.useState<{ type: "success" | "error"; text: string } | null>(null);

  // Password
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [savingPassword, setSavingPassword] = React.useState(false);
  const [passwordMsg, setPasswordMsg] = React.useState<{ type: "success" | "error"; text: string } | null>(null);
  const [pwErrors, setPwErrors] = React.useState<{ current?: string; new?: string; confirm?: string }>({});

  // Sessions
  const [sessions, setSessions] = React.useState<Session[]>([]);
  const [sessionsLoading, setSessionsLoading] = React.useState(true);
  const [revokingOther, setRevokingOther] = React.useState(false);

  // Deactivate dialog
  const [deactivateOpen, setDeactivateOpen] = React.useState(false);
  const [deactivating, setDeactivating] = React.useState(false);
  const [deactivateError, setDeactivateError] = React.useState("");
  const [deactivateReason, setDeactivateReason] = React.useState("");
  const [deactivateOther, setDeactivateOther] = React.useState("");
  const [deactivateWord, setDeactivateWord] = React.useState("");
  // The same dialog deactivates or deletes the account (X9); only the words and the call differ.
  const [leaveMode, setLeaveMode] = React.useState<"deactivate" | "delete">("deactivate");
  const deleting = leaveMode === "delete";
  const confirmWord = deleting ? "DELETE" : "DEACTIVATE";
  const deactivateReasonText = deactivateReason === "other"
    ? (deactivateOther.trim() ? `Other: ${deactivateOther.trim()}` : "")
    : deactivateReason;
  const canDeactivate = deactivateReasonText !== "" && deactivateWord.trim().toUpperCase() === confirmWord;
  const openLeave = (mode: "deactivate" | "delete") => { setLeaveMode(mode); setDeactivateOpen(true); };

  const closeDeactivate = () => {
    setDeactivateOpen(false);
    setDeactivateError("");
    setDeactivateReason("");
    setDeactivateOther("");
    setDeactivateWord("");
  };

  const handleDeactivate = async () => {
    if (!canDeactivate) return;
    setDeactivating(true);
    setDeactivateError("");
    try {
      if (deleting) {
        const { deletion_due_at } = await api.deleteAccount(deactivateReasonText);
        const due = new Date(deletion_due_at).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
        setUser(null);
        toast.success({ title: "Account scheduled for deletion", description: `It will be deleted on ${due}. Sign in before then to restore it.` });
      } else {
        await api.deactivateAccount(deactivateReasonText);
        setUser(null);
        toast.success({ title: "Account deactivated", description: "Sign in within 30 days to bring it back." });
      }
      router.push("/");
    } catch (err) {
      setDeactivateError(err instanceof Error ? err.message : `Could not ${deleting ? "delete" : "deactivate"} your account. Please try again.`);
      setDeactivating(false);
    }
  };

  // Sync form fields when user loads
  React.useEffect(() => {
    if (user) {
      setName(user.name);
      setEmail(user.email ?? "");
    }
  }, [user?.id]);

  // Load sessions
  React.useEffect(() => {
    api.getSessions()
      .then(setSessions)
      .catch(() => setSessions([]))
      .finally(() => setSessionsLoading(false));
  }, []);

  // Phone-only accounts (signed up with a phone, no email) can add an email here as a
  // second contact. Accounts that already have an email edit it via updateProfile instead.
  const hasEmail = !!user?.email;
  // Accounts created with Google have no password of their own until they create one here.
  const creatingPassword = user?.has_password === false;
  const emailVerified = !!user?.email_verified_at;
  const emailChanged = email !== (user?.email ?? "");
  const nameChanged = name.trim() !== (user?.name ?? "");

  const kycStatus: KycStatus = (() => {
    if (user?.is_verified_id) return "verified";
    if (user?.kyc_status === "pending") return "pending";
    if (user?.kyc_status === "rejected") return "rejected";
    return "not_submitted";
  })();

  // ── Handlers ──

  // PhoneInput collects the local part only — convert to E.164 the same way sign-up does.
  const e164NewPhone = () => toE164Kh(newPhone);

  const handleSendPhoneOtp = async () => {
    if (!newPhone.replace(/\D/g, "")) return;
    // Nothing to change (and no code to send) when it is the number already on the account.
    if (user?.telephone && e164NewPhone() === user.telephone) {
      setPhoneMsg({ type: "error", text: "That is already the phone number on your account." });
      return;
    }
    setSendingPhoneOtp(true);
    setPhoneMsg(null);
    try {
      const delivery = await api.sendPhoneOtp(e164NewPhone());
      setPhoneBotUrl(delivery.delivered ? null : delivery.bot_url);
      setPhoneOtpSent(true);
    } catch (err) {
      setPhoneMsg({ type: "error", text: err instanceof Error ? err.message : "Failed to send code." });
    } finally {
      setSendingPhoneOtp(false);
    }
  };

  const handleUpdatePhone = async () => {
    setSavingPhone(true);
    setPhoneMsg(null);
    try {
      const updatedUser = await api.updatePhone(e164NewPhone(), phoneCode);
      setUser(updatedUser);
      setPhoneDialogOpen(false);
      setNewPhone("");
      setPhoneCode("");
      setPhoneOtpSent(false);
      setPhoneBotUrl(null);
      setPhoneMsg({ type: "success", text: "Phone number updated successfully." });
    } catch (err) {
      setPhoneMsg({ type: "error", text: err instanceof Error ? err.message : "Failed to update phone." });
    } finally {
      setSavingPhone(false);
    }
  };

  const handleAvatarPick = (file: File) => {
    setPendingAvatar({ file, url: URL.createObjectURL(file) });
    setPendingAvatarRemove(false);
    setAvatarError(null);
  };

  const handleAvatarRemove = () => {
    setPendingAvatar(null);
    setPendingAvatarRemove(true);
    setAvatarError(null);
  };

  const handleAvatarUndo = () => {
    setPendingAvatar(null);
    setPendingAvatarRemove(false);
    setAvatarError(null);
  };

  const handleSaveAvatar = async () => {
    setSavingAvatar(true);
    setAvatarError(null);
    try {
      if (pendingAvatar) {
        setUser(await api.uploadProfileImage(pendingAvatar.file));
        setPendingAvatar(null);
      } else if (pendingAvatarRemove) {
        setUser(await api.deleteProfileImage());
        setPendingAvatarRemove(false);
      }
    } catch (err) {
      setAvatarError(err instanceof Error ? err.message : "Could not save your photo. Please try again.");
    } finally {
      setSavingAvatar(false);
    }
  };

  const handleSaveProfile = async () => {
    setSavingProfile(true);
    setProfileMsg(null);
    try {
      // Phone-only accounts add their email through handleAddEmail, not here — only send
      // the email field for accounts that already have one (so we never blank it out).
      const updatedUser = await api.updateUserProfile({ name, ...(hasEmail ? { email } : {}) });
      setUser(updatedUser);
      setProfileMsg({
        type: "success",
        text: hasEmail && emailChanged
          ? "Profile saved. A verification link has been sent to your new email."
          : "Profile saved successfully.",
      });
    } catch (err) {
      setProfileMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to save profile.",
      });
    } finally {
      setSavingProfile(false);
    }
  };

  // An error belongs under the email box. On success the box goes away (the account now
  // has an email), so the confirmation shows in the section's message instead.
  const handleAddEmail = async () => {
    if (!email.trim()) return;
    setAddingEmail(true);
    setProfileMsg(null);
    setAddEmailError(null);
    try {
      const updatedUser = await api.addEmail(email.trim());
      setUser(updatedUser);
      setProfileMsg({ type: "success", text: "Email added. Check your inbox to verify it." });
    } catch (err) {
      setAddEmailError(err instanceof Error ? err.message : "Failed to add email.");
    } finally {
      setAddingEmail(false);
    }
  };

  const handleChangePassword = async () => {
    setPasswordMsg(null);
    const errs: typeof pwErrors = {};
    if (!creatingPassword && !currentPassword) errs.current = "Current password is required";
    if (!newPassword) errs.new = "New password is required";
    else if (newPassword.length < 8) errs.new = "Password must be at least 8 characters";
    else if (!creatingPassword && newPassword === currentPassword) errs.new = "Choose a password that is different from your current one.";
    if (!confirmPassword) errs.confirm = "Please confirm your new password";
    else if (newPassword && newPassword !== confirmPassword) errs.confirm = "Passwords do not match";
    setPwErrors(errs);
    if (Object.keys(errs).length > 0) return;
    setSavingPassword(true);
    try {
      const { user: updatedUser } = await api.changePassword({
        ...(creatingPassword ? {} : { current_password: currentPassword }),
        password: newPassword,
        password_confirmation: confirmPassword,
      });
      setUser(updatedUser);
      setPasswordMsg({
        type: "success",
        text: creatingPassword
          ? "Password created. You can now also sign in with your email and this password."
          : "Password changed successfully.",
      });
      setPwErrors({});
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setPasswordMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to change password.",
      });
    } finally {
      setSavingPassword(false);
    }
  };

  const handleRevokeSession = async (id: number) => {
    try {
      await api.revokeSession(id);
      setSessions((prev) => prev.filter((s) => s.id !== id));
    } catch {
      // silently fail
    }
  };

  const handleRevokeOther = async () => {
    setRevokingOther(true);
    try {
      await api.revokeOtherSessions();
      setSessions((prev) => prev.filter((s) => s.current));
    } catch {
      // silently fail
    } finally {
      setRevokingOther(false);
    }
  };

  const formatSessionTime = (isoString: string | null) => {
    if (!isoString) return "Never";
    const d = new Date(isoString);
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 2) return "Active now";
    if (diffMins < 60) return `${diffMins} minutes ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours} hour${diffHours === 1 ? "" : "s"} ago`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 7) return `${diffDays} days ago`;
    return d.toLocaleDateString();
  };

  // Token names are now device labels from the backend ("Chrome · Windows",
  // "Safari · iPhone"). Tokens created before that change are still named
  // "api-token" — show those as "Unknown device".
  const displaySessionName = (tokenName: string) =>
    tokenName === "api-token" ? "Unknown device" : tokenName;

  const guessDevice = (tokenName: string): "desktop" | "mobile" => {
    const lower = tokenName.toLowerCase();
    if (["iphone", "ipad", "android", "mobile"].some((k) => lower.includes(k))) return "mobile";
    return "desktop";
  };

  if (!user) {
    return (
      <div className={bootLoading}>
        <Spinner size={40} className={spinnerPrimary} />
      </div>
    );
  }

  return (
    <div className={pageContainer}>
      {/* Page header */}
      <div className={pageHeader}>
        <p className={pageKicker}>Account</p>
        <h1 className={pageTitle}>Settings</h1>
        <p className={pageSub}>Manage your profile, security, and account preferences.</p>
      </div>

      <div className={sectionsStack}>
        {/* 1. Profile photo */}
        <Section title="Profile photo" description="This is how clients will see you across Kickair.">
          <div className={photoRow}>
            <div className={avatarWrap}>
              <Avatar
                name={user.name}
                src={pendingAvatar?.url ?? (pendingAvatarRemove ? undefined : user.avatar_url ?? undefined)}
                px={80}
                style={avatarStyle}
              />
              {savingAvatar && (
                <div className={avatarBusy}>
                  <Spinner size={24} className={spinnerWhite} />
                </div>
              )}
            </div>
            <div className={photoSide}>
              <div className={photoButtons}>
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/jpg,image/jpeg,image/png,image/webp"
                  className={hiddenInput}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleAvatarPick(file);
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  disabled={savingAvatar}
                  onClick={() => avatarInputRef.current?.click()}
                  className={btn({ tone: "secondary" })}
                >
                  <Upload size={18} className={btnStartIcon} />
                  Upload photo
                </button>
                {photoChanged ? (
                  <>
                    <button
                      type="button"
                      disabled={savingAvatar}
                      onClick={handleSaveAvatar}
                      className={btn({ tone: "primary" })}
                    >
                      {savingAvatar ? <Spinner size={16} className={spinnerWhite} /> : "Save photo"}
                    </button>
                    <button
                      type="button"
                      disabled={savingAvatar}
                      onClick={handleAvatarUndo}
                      className={btn({ tone: "ghost" })}
                    >
                      Undo
                    </button>
                  </>
                ) : user.avatar_url ? (
                  <button
                    type="button"
                    disabled={savingAvatar}
                    onClick={handleAvatarRemove}
                    className={btn({ tone: "ghost" })}
                  >
                    Remove
                  </button>
                ) : null}
              </div>
              <p className={photoHint}>
                {pendingAvatar
                  ? "Press Save photo to keep this photo."
                  : pendingAvatarRemove
                    ? "Press Save photo to remove your photo."
                    : <>JPG or PNG, max 5&nbsp;MB.</>}
              </p>
              {avatarError && (
                <Alert tone="error" className={alertSpaced}>
                  {avatarError}
                </Alert>
              )}
            </div>
          </div>
        </Section>

        {/* 2. Personal information */}
        <Section
          title="Personal information"
          description={hasEmail ? "Your name and contact email." : "Your name and account contacts."}
        >
          <div className={infoGrid({ twoUp: hasEmail })}>
            <TextInput label="Full name" required value={name} onChange={setName} maxLength={NAME_MAX} />
            {hasEmail && (
              <div>
                <div className={labelRow}>
                  <label className={fieldLabelCss}>
                    Email <span className={requiredMark}>*</span>
                  </label>
                  <StatusChip
                    label={emailVerified ? "Verified" : "Unverified"}
                    variant={emailVerified ? "success" : "warn"}
                  />
                </div>
                <TextInput type="email" value={email} onChange={setEmail} />
              </div>
            )}
          </div>

          {hasEmail && emailChanged && (
            <div className={hintRow}>
              <Info size={14} className={hintIcon} />
              <p className={hintText}>A verification link will be sent to your new email.</p>
            </div>
          )}

          {profileMsg && (
            <Alert tone={profileMsg.type} className={alertSpaced}>
              {profileMsg.text}
            </Alert>
          )}

          {(nameChanged || (hasEmail && emailChanged) || savingProfile) && (
            <div className={actionsRight}>
              <button
                type="button"
                disabled={savingProfile || !name.trim()}
                onClick={handleSaveProfile}
                className={btn({ tone: "primary" })}
              >
                {savingProfile ? <Spinner size={16} className={spinnerWhite} /> : "Save changes"}
              </button>
            </div>
          )}

          {/* Add email — phone-only accounts add their email here as a second contact */}
          {!hasEmail && (
            <div className={addEmailBlock}>
              <div className={addEmailHead}>
                <p className={addEmailTitle}>Email address</p>
                <StatusChip label="Not added" variant="neutral" />
              </div>
              <p className={addEmailText}>
                Add an email as a second way to sign in and to receive order notifications. We&apos;ll
                send a verification link to confirm it.
              </p>
              <div className={stackRow}>
                <div className={flexOne}>
                  <TextInput
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(v) => { setEmail(v); setAddEmailError(null); }}
                    autoComplete="email"
                    disabled={addingEmail}
                    error={addEmailError ?? undefined}
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddEmail}
                  disabled={addingEmail || !email.trim()}
                  className={btn({ tone: "primary", nowrap: true })}
                >
                  {addingEmail ? <Spinner size={16} className={spinnerWhite} /> : "Add email"}
                </button>
              </div>
            </div>
          )}
        </Section>

        {/* 3. Phone number */}
        <Section
          title="Phone number"
          description="Used for two-factor authentication and order alerts."
        >
          {phoneMsg && (
            <Alert tone={phoneMsg.type} onClose={() => setPhoneMsg(null)} className={alertPhone}>
              {phoneMsg.text}
            </Alert>
          )}

          <div className={stackRowCentered}>
            <div className={flexOne}>
              <TextInput type="tel" value={phone || ""} placeholder="No phone number added" disabled />
            </div>
            {phone && (
              <StatusChip
                label={phoneVerified ? "Verified" : "Unverified"}
                variant={phoneVerified ? "success" : "warn"}
              />
            )}
            <button
              type="button"
              onClick={() => {
                setNewPhone("");
                setPhoneCode("");
                setPhoneOtpSent(false);
                setPhoneMsg(null);
                setPhoneDialogOpen(true);
              }}
              className={btn({ tone: "secondary", nowrap: true })}
            >
              {phone ? (phoneVerified ? "Change" : "Verify") : "Add phone"}
            </button>
          </div>

          {phone && !phoneVerified && (
            <div role="alert" className={phoneWarning}>
              <AlertTriangle size={18} />
              <div className={phoneWarningMsg}>
                Verify your phone to increase trust with clients and unlock 2FA.
              </div>
            </div>
          )}
        </Section>

        {/* Phone OTP dialog */}
        <BareModal
          open={phoneDialogOpen}
          onOpenChange={(open) => { if (!open && !savingPhone) setPhoneDialogOpen(false); }}
          maxW="460px"
          className={dialogPaper}
        >
          <div className={dialogContent}>
            <p className={dialogTitle}>
              {phone ? (phoneVerified ? "Change phone number" : "Verify phone number") : "Add phone number"}
            </p>
            <p className={dialogDesc}>
              {phone && !phoneVerified
                ? "Enter your Cambodian mobile number below. We'll send a verification code to it via Telegram."
                : "Enter your Cambodian mobile number. We'll send a verification code via Telegram."}
            </p>

            {phoneMsg?.type === "error" && (
              <Alert tone="error" onClose={() => setPhoneMsg(null)} className={alertPhone}>
                {phoneMsg.text}
              </Alert>
            )}

            <div className={dialogStack}>
              {/* Phone input + send code */}
              <div className={dialogPhoneRow}>
                <div className={flexOne}>
                  <PhoneInput
                    placeholder="12 345 678"
                    value={newPhone}
                    onChange={(v) => { setNewPhone(v); setPhoneOtpSent(false); setPhoneBotUrl(null); setPhoneCode(""); }}
                    disabled={savingPhone}
                    size="sm"
                    helper="Cambodian number, digits only. We add the +855 for you."
                  />
                </div>
                <button
                  type="button"
                  onClick={() => handleSendPhoneOtp()}
                  disabled={sendingPhoneOtp || !newPhone.replace(/\D/g, "") || savingPhone}
                  className={btn({ tone: "secondary", wide: true })}
                >
                  {sendingPhoneOtp
                    ? <Spinner size={14} className={spinnerPrimary} />
                    : phoneOtpSent ? "Resend" : "Send code"}
                </button>
              </div>

              {/* Code input — shown after OTP sent. If the number is not linked to the
                  bot yet, the user links it first; the code then arrives on its own. */}
              {phoneOtpSent && (
                <>
                  {phoneBotUrl ? (
                    <>
                      <p className={otpHint}>
                        <strong>{e164NewPhone()}</strong> isn&rsquo;t linked to our Telegram bot yet.
                        Link it once and your code arrives there right away.
                      </p>
                      <TelegramLinkSteps botUrl={phoneBotUrl} />
                    </>
                  ) : (
                    <p className={otpHint}>
                      We sent a 6-digit code to <strong>{e164NewPhone()}</strong> via{" "}
                      <strong>Telegram</strong>. Check your Telegram app.
                    </p>
                  )}
                  <OtpInput value={phoneCode} onChange={setPhoneCode} disabled={savingPhone} autoFocus={!phoneBotUrl} />
                </>
              )}
            </div>
          </div>
          <div className={dialogActions}>
            <button
              type="button"
              onClick={() => setPhoneDialogOpen(false)}
              disabled={savingPhone}
              className={btn({ tone: "secondaryFlat", grow: true })}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleUpdatePhone}
              disabled={!phoneOtpSent || phoneCode.length < 6 || savingPhone}
              className={btn({ tone: "primary", grow: true })}
            >
              {savingPhone
                ? <Spinner size={16} className={spinnerWhite} />
                : "Confirm"}
            </button>
          </div>
        </BareModal>

        {/* 4. Password */}
        <Section
          title={creatingPassword ? "Create a password" : "Password"}
          description={creatingPassword
            ? "You signed up with Google, so your account has no password yet. Create one to also sign in with your email and password. Use at least 8 characters."
            : "Use at least 8 characters with a mix of letters, numbers, and symbols."}
        >
          <div className={fieldStack}>
            {!creatingPassword && (
              <PasswordInput
                label="Current password"
                placeholder="Enter current password"
                autoComplete="new-password"
                value={currentPassword}
                onChange={(v) => { setCurrentPassword(v); setPwErrors(p => ({ ...p, current: undefined })); }}
                required
                error={pwErrors.current}
              />
            )}
            <PasswordInput
              label="New password"
              placeholder="Enter new password (8+ characters)"
              autoComplete="new-password"
              value={newPassword}
              onChange={(v) => { setNewPassword(v); setPwErrors(p => ({ ...p, new: undefined })); }}
              required
              error={pwErrors.new}
            />
            <PasswordInput
              label="Confirm new password"
              placeholder="Re-enter new password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(v) => { setConfirmPassword(v); setPwErrors(p => ({ ...p, confirm: undefined })); }}
              required
              error={pwErrors.confirm}
            />
          </div>

          {passwordMsg && (
            <Alert tone={passwordMsg.type} className={alertSpaced}>
              {passwordMsg.text}
            </Alert>
          )}

          <div className={actionsRight}>
            <button
              type="button"
              disabled={savingPassword}
              onClick={handleChangePassword}
              className={btn({ tone: "primary" })}
            >
              {savingPassword ? <Spinner size={16} className={spinnerWhite} /> : creatingPassword ? "Create password" : "Update password"}
            </button>
          </div>
        </Section>

        {/* 5. Identity verification (KYC) */}
        <Section
          title="Identity verification"
          description="Confirm your identity to unlock all marketplace features."
        >
          <KycCard status={kycStatus} onSubmit={() => router.push("/dashboard/kyc")} />
        </Section>

        {/* 6. Active sessions. (Saved payment methods come back with the real gateway;
            the mock card list is still in components/payment/SavedPaymentMethods.) */}
        <Section
          title="Active sessions"
          description="Devices currently signed in to your account."
        >
          {sessionsLoading ? (
            <div className={sessionsLoadingWrap}>
              <Spinner size={24} className={spinnerPrimary} />
            </div>
          ) : sessions.length === 0 ? (
            <p className={sessionsEmpty}>No active sessions found.</p>
          ) : (
            <div>
              {sessions.map((s, i) => (
                <React.Fragment key={s.id}>
                  {i > 0 && <div className={sessionDivider} />}
                  <div className={sessionRow}>
                    <div className={sessionIcon}>
                      {guessDevice(s.name) === "desktop" ? (
                        <Monitor size={18} />
                      ) : (
                        <Smartphone size={18} />
                      )}
                    </div>
                    <div className={sessionBody}>
                      <div className={sessionNameRow}>
                        <p className={sessionName}>{displaySessionName(s.name)}</p>
                        {s.current && <StatusChip label="This device" variant="success" />}
                      </div>
                      <p className={sessionMeta}>
                        {(() => {
                          const rel = formatSessionTime(s.last_used_at || s.created_at);
                          return rel === "Active now"
                            ? rel
                            : `Last active ${rel.charAt(0).toLowerCase()}${rel.slice(1)}`;
                        })()}
                      </p>
                    </div>
                    {!s.current && (
                      <button
                        type="button"
                        onClick={() => handleRevokeSession(s.id)}
                        className={btn({ tone: "secondary" })}
                      >
                        Revoke
                      </button>
                    )}
                  </div>
                </React.Fragment>
              ))}
            </div>
          )}

          {sessions.length > 1 && (
            <div className={signOutRow}>
              <button
                type="button"
                disabled={revokingOther}
                onClick={handleRevokeOther}
                className={btn({ tone: "ghostDanger" })}
              >
                {revokingOther ? (
                  <Spinner size={14} className={spinnerDanger} />
                ) : (
                  "Sign out of all other sessions"
                )}
              </button>
            </div>
          )}
        </Section>

        {/* 7. Danger zone */}
        <div className={dangerBox}>
          <div className={flexOne}>
            <p className={dangerTitle}>Deactivate account</p>
            <p className={dangerText}>
              Your profile is hidden{user?.is_freelancer ? " and your services are delisted (moved to Drafts)" : ""}. All
              active orders must be completed first. Sign in within 30 days to reactivate.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openLeave("deactivate")}
            className={btn({ tone: "dangerOutline" })}
          >
            Deactivate account
          </button>
        </div>
        <div className={dangerBox}>
          <div className={flexOne}>
            <p className={dangerTitle}>Delete account</p>
            <p className={dangerText}>
              Your account is switched off now and deleted for good after 30 days. Until then you can restore it by
              signing in. Your orders must be finished and your wallet empty first.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openLeave("delete")}
            className={btn({ tone: "dangerOutline" })}
          >
            Delete account
          </button>
        </div>
      </div>

      {/* Deactivate confirmation dialog */}
      <BareModal
        open={deactivateOpen}
        onOpenChange={(open) => { if (!open && !deactivating) closeDeactivate(); }}
        maxW="480px"
        className={dialogPaper}
      >
        <div className={dialogContent}>
          <div className={deactivateHead}>
            <span className={deactivateIcon} aria-hidden>
              <AlertTriangle size={20} />
            </span>
            <div>
              <p className={dialogTitle}>{deleting ? "Delete your account?" : "Deactivate your account?"}</p>
              <p className={dialogDesc}>
                {deleting
                  ? "Your account is switched off now and you'll be signed out everywhere. In 30 days your name, contact details, profile, services and ID documents are wiped for good. Sign in before then to restore it. Orders, payments and reviews stay in the other person's history under \u201cDeleted user\u201d."
                  : "Your profile will be hidden and you'll be signed out everywhere. You can reactivate within 30 days by signing back in."}
              </p>
            </div>
          </div>

          {user?.is_freelancer && (
            <div className={css({ mt: "16px" })}>
              <Alert tone="warning">
                All your live services will be delisted and moved to Drafts. If you come back, publish them again from My
                Services; each one goes to admin review before it is live again.
              </Alert>
            </div>
          )}

          <div className={deactivateSection}>
            <p className={deactivateLabel}>Why are you leaving?</p>
            <RadioGroup
              ariaLabel="Why are you leaving?"
              value={deactivateReason}
              onChange={setDeactivateReason}
              disabled={deactivating}
              options={DEACTIVATE_REASONS}
              className={deactivateOptions}
              itemClassName={deactivateOption}
            />
            {deactivateReason === "other" && (
              <div>
                <TextArea
                  value={deactivateOther}
                  onChange={setDeactivateOther}
                  placeholder="Tell us a little more"
                  maxLength={400}
                  minRows={2}
                  disabled={deactivating}
                />
              </div>
            )}
          </div>

          <div className={deactivateDivider}>
            <p className={deactivateLabel}>
              To confirm, type <span className={deactivateWordChip}>{confirmWord}</span> below
            </p>
            <TextInput
              value={deactivateWord}
              onChange={setDeactivateWord}
              placeholder={confirmWord}
              disabled={deactivating}
              autoComplete="off"
            />
          </div>
          {deactivateError && (
            <div className={css({ mt: "12px" })}>
              <Alert tone="error">{deactivateError}</Alert>
            </div>
          )}
        </div>
        <div className={dialogActionsTight}>
          <button
            type="button"
            disabled={deactivating}
            onClick={closeDeactivate}
            className={btn({ tone: "ghost" })}
          >
            Cancel
          </button>
          <button type="button" disabled={deactivating || !canDeactivate} onClick={handleDeactivate} className={btn({ tone: "dangerSolid" })}>
            {deactivating ? (deleting ? "Deleting…" : "Deactivating…") : deleting ? "Delete account" : "Deactivate"}
          </button>
        </div>
      </BareModal>
    </div>
  );
}

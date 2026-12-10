"use client";

import { useState } from "react";
import { css } from "styled-system/css";
import type { User } from "@/types/user";
import { VerifyBody, VerifyButton, VerifyCard, VerifyHeadline, VerifyNotice, VerifyOverline } from "./verifyKit";

interface AccountWallProps {
  user: User;
  onReactivate: () => Promise<unknown>;
  onLogout: () => Promise<void>;
}

const gap20 = css({ mt: "20px" });
const strong = css({ color: "ink", fontWeight: 600 });
const actions = css({ mt: "28px", display: "flex", gap: "12px", flexWrap: "wrap" });
const footer = css({ mt: "36px", pt: "24px", borderTopWidth: "1px", borderTopStyle: "solid", borderTopColor: "hairline" });
const footerTitle = css({ textStyle: "ui", fontWeight: 600, color: "ink", mb: "4px" });
const footerBody = css({ textStyle: "ui", color: "ink3" });

function longDate(value: string | null | undefined): string {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
}

/**
 * Full-screen wall shown in place of the site while the account is switched off: the
 * owner deactivated it, or asked to delete it, and signed in again within the 30 days.
 * Nothing else works until they bring it back or log out (the API refuses the rest).
 */
export default function AccountWall({ user, onReactivate, onLogout }: AccountWallProps) {
  const [busy, setBusy] = useState<"reactivate" | "logout" | null>(null);
  const [error, setError] = useState("");
  const deleting = !!user.deletion_due_at;

  const reactivate = async () => {
    setBusy("reactivate");
    setError("");
    try {
      await onReactivate();
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "We couldn't bring your account back. Please try again.");
      setBusy(null);
    }
  };

  const logout = async () => {
    setBusy("logout");
    try {
      await onLogout();
    } finally {
      setBusy(null);
    }
  };

  return (
    <VerifyCard>
      <VerifyOverline>{deleting ? "Account deletion" : "Account deactivated"}</VerifyOverline>
      <VerifyHeadline>
        {deleting ? (
          <>
            Your account is
            <br />
            being deleted.
          </>
        ) : (
          <>
            Welcome back,
            <br />
            {user.name.split(" ")[0]}.
          </>
        )}
      </VerifyHeadline>

      <div className={gap20}>
        {deleting ? (
          <VerifyBody>
            You asked to delete this account. It will be deleted for good on{" "}
            <strong className={strong}>{longDate(user.deletion_due_at)}</strong>. Until then you can still restore it.
          </VerifyBody>
        ) : (
          <VerifyBody>
            You deactivated this account on <strong className={strong}>{longDate(user.deactivated_at)}</strong>. It stays hidden
            until you reactivate it.
          </VerifyBody>
        )}
      </div>

      {user.is_freelancer && (
        <div className={gap20}>
          <VerifyBody>
            Your services were moved to <strong className={strong}>Drafts</strong>. After you{" "}
            {deleting ? "restore" : "reactivate"} the account, publish them again from My Services. Each one goes to admin
            review before it is live again.
          </VerifyBody>
        </div>
      )}

      {error && <VerifyNotice tone="error">{error}</VerifyNotice>}

      <div className={actions}>
        <VerifyButton onClick={reactivate} disabled={busy !== null}>
          {busy === "reactivate" ? "Bringing it back…" : deleting ? "Restore my account" : "Reactivate my account"}
        </VerifyButton>
        <VerifyButton variant="secondary" onClick={logout} disabled={busy !== null}>
          {busy === "logout" ? "Logging out…" : "Log out"}
        </VerifyButton>
      </div>

      <div className={footer}>
        <div className={footerTitle}>{deleting ? "If you do nothing" : "Not ready yet?"}</div>
        <p className={footerBody}>
          {deleting
            ? "Your name, contact details, profile, services and ID documents are wiped on that date. Orders, payments and reviews stay in the other person's history under “Deleted user”."
            : "Log out and your account stays hidden. You can come back by signing in within 30 days of deactivating; after that, contact support."}
        </p>
      </div>
    </VerifyCard>
  );
}

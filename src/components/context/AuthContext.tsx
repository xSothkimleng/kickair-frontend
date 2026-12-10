"use client";

import { createContext, useContext, useState, useEffect, useRef, ReactNode, useCallback } from "react";
import { usePathname } from "next/navigation";
import { api, ACCOUNT_CHANGED_EVENT, EmailUnverifiedError } from "@/lib/api";
import { User, EmailRegisterData, PhoneRegisterData } from "@/types/user";
import EmailVerificationWall from "@/components/auth/EmailVerificationWall";
import AccountWall from "@/components/auth/AccountWall";
import RestrictionWall, { isFinishingPath, RestrictionBanner } from "@/components/auth/RestrictionWall";
import { toast } from "@/components/ds";

const PENDING_EMAIL_KEY = "pending_verification_email";

interface AuthContextType {
  user: User | null;
  loading: boolean;
  emailVerificationPending: boolean;
  pendingEmail: string | null;
  loginEmail: (email: string, password: string) => Promise<User>;
  loginPhone: (telephone: string, password: string) => Promise<User>;
  googleAuth: (accessToken: string, roles?: { is_client?: boolean; is_freelancer?: boolean }) => Promise<User>;
  registerEmail: (data: EmailRegisterData) => Promise<void>;
  registerPhone: (data: PhoneRegisterData) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  resendVerification: () => Promise<void>;
  enableRole: (role: "client" | "freelancer") => Promise<User>;
  /** From the account wall: bring a deactivated (or deleting) account back. */
  reactivateAccount: () => Promise<User>;
  setUser: (user: User | null) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function isEmailUnverified(user: User): boolean {
  return !!user.email && !user.email_verified_at;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [emailVerificationPending, setEmailVerificationPending] = useState(false);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);

  const refreshUser = useCallback(async () => {
    try {
      const updatedUser = await api.getUser();
      setUser(updatedUser);
      if (isEmailUnverified(updatedUser)) {
        setEmailVerificationPending(true);
        setPendingEmail(updatedUser.email);
      } else {
        setEmailVerificationPending(false);
        setPendingEmail(null);
        localStorage.removeItem(PENDING_EMAIL_KEY);
      }
    } catch (err) {
      if (err instanceof EmailUnverifiedError) {
        setEmailVerificationPending(true);
        const stored = localStorage.getItem(PENDING_EMAIL_KEY);
        setPendingEmail(stored);
      } else {
        setUser(null);
      }
    }
  }, []);

  // A request found the account changed (suspended, banned, locked out, signed out
  // elsewhere): re-read it so the right wall shows. At most once every 10 seconds, so a
  // page that keeps asking for something refused can't loop.
  const lastAccountCheck = useRef(0);
  useEffect(() => {
    const onAccountChanged = () => {
      if (Date.now() - lastAccountCheck.current < 10_000) return;
      lastAccountCheck.current = Date.now();
      refreshUser();
    };
    window.addEventListener(ACCOUNT_CHANGED_EVENT, onAccountChanged);
    return () => window.removeEventListener(ACCOUNT_CHANGED_EVENT, onAccountChanged);
  }, [refreshUser]);

  const pathname = usePathname();

  useEffect(() => {
    api
      .getUser()
      .then((fetchedUser) => {
        setUser(fetchedUser);
        if (isEmailUnverified(fetchedUser)) {
          setEmailVerificationPending(true);
          setPendingEmail(fetchedUser.email);
        }
      })
      .catch((err) => {
        if (err instanceof EmailUnverifiedError) {
          setEmailVerificationPending(true);
          const stored = localStorage.getItem(PENDING_EMAIL_KEY);
          setPendingEmail(stored);
        } else {
          setUser(null);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const loginEmail = async (email: string, password: string): Promise<User> => {
    const { user: loggedInUser } = await api.loginEmail(email, password);
    setUser(loggedInUser);
    if (isEmailUnverified(loggedInUser)) {
      setEmailVerificationPending(true);
      setPendingEmail(loggedInUser.email);
      localStorage.setItem(PENDING_EMAIL_KEY, loggedInUser.email);
    }
    return loggedInUser;
  };

  const loginPhone = async (telephone: string, password: string): Promise<User> => {
    const { user: loggedInUser } = await api.loginPhone(telephone, password);
    setUser(loggedInUser);
    return loggedInUser;
  };

  const googleAuth = async (accessToken: string, roles?: { is_client?: boolean; is_freelancer?: boolean }): Promise<User> => {
    const { user: authedUser } = await api.googleAuth(accessToken, roles);
    setUser(authedUser);
    // Google emails arrive pre-verified — clear any lingering verification state.
    setEmailVerificationPending(false);
    setPendingEmail(null);
    localStorage.removeItem(PENDING_EMAIL_KEY);
    return authedUser;
  };

  const registerEmail = async (data: EmailRegisterData) => {
    const registeredUser = await api.registerEmail(data);
    setUser(registeredUser);
    setEmailVerificationPending(true);
    setPendingEmail(data.email);
    localStorage.setItem(PENDING_EMAIL_KEY, data.email);
  };

  const registerPhone = async (data: PhoneRegisterData) => {
    const registeredUser = await api.registerPhone(data);
    setUser(registeredUser);
  };

  const logout = async () => {
    try {
      await api.logout();
    } catch {
      api.clearToken();
    }
    setUser(null);
    setEmailVerificationPending(false);
    setPendingEmail(null);
    localStorage.removeItem(PENDING_EMAIL_KEY);
  };

  const resendVerification = async () => {
    await api.resendVerificationEmail();
  };

  const enableRole = async (role: "client" | "freelancer"): Promise<User> => {
    const updated = await api.enableRole(role);
    setUser(updated);
    return updated;
  };

  const reactivateAccount = async (): Promise<User> => {
    const updated = await api.reactivateAccount();
    setUser(updated);
    toast.success({
      title: "Welcome back",
      description: updated.is_freelancer
        ? "Your account is active again. Your services are in Drafts: publish them from My Services when you're ready."
        : "Your account is active again.",
    });
    return updated;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        emailVerificationPending,
        pendingEmail,
        loginEmail,
        loginPhone,
        googleAuth,
        registerEmail,
        registerPhone,
        logout,
        refreshUser,
        resendVerification,
        enableRole,
        reactivateAccount,
        setUser,
      }}
    >
      {/* Suspended or banned (13.3): the wall, except on the order and chat pages they may still finish. */}
      {!loading && user?.restriction && !user.is_admin && !(user.restriction.stage === "finishing" && isFinishingPath(pathname)) ? (
        <RestrictionWall user={{ ...user, restriction: user.restriction }} onRefresh={refreshUser} onLogout={logout} />
      ) : /* A switched-off account (deactivated / waiting to be deleted) signs in to this wall only. */
      !loading && user?.deactivated_at && !user.is_admin ? (
        <AccountWall user={user} onReactivate={reactivateAccount} onLogout={logout} />
      ) : !loading && emailVerificationPending && !user?.is_admin ? (
        <EmailVerificationWall email={pendingEmail} onResend={resendVerification} onLogout={logout} />
      ) : (
        <>
          {!loading && user?.restriction && !user.is_admin && <RestrictionBanner kind={user.restriction.kind} />}
          {children}
        </>
      )}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
};

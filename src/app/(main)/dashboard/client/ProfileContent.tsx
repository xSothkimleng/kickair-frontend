"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import RichTextEditor from "@/components/ui/RichTextEditor";
import { MapPin, Globe, Shield, IdCard, Phone, Camera, Building2, Pencil } from "lucide-react";
import { css } from "styled-system/css";
import { Alert, Skeleton, Spinner, toast } from "@/components/ds";
import { useAuth } from "@/components/context/AuthContext";
import { api } from "@/lib/api";
import { ClientProfile, ClientProfileRequest, Industry } from "@/types/user";
import { TextInput, AutocompleteInput } from "@/components/ui/inputs";
import { ProfileAvatar, SectionCard, Field, VerifyRow } from "@/components/profile/profileKit";

const CLIENT_SIZES = ["1-10", "11-50", "51-200", "201-500", "500+"] as const;

const primaryBtn = css({
  display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px",
  h: "38px", px: "20px", borderRadius: "999px", border: "none",
  bg: "#000", color: "#fff", textStyle: "ui", fontWeight: 600,
  cursor: "pointer", boxShadow: "none", whiteSpace: "nowrap",
  _hover: { bg: "rgba(0,0,0,0.8)", boxShadow: "none" },
  _disabled: { bg: "rgba(0,0,0,0.25)", color: "#fff", cursor: "default", pointerEvents: "none" },
});
const secBtn = css({
  display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px",
  h: "34px", pl: "10px", pr: "14px", borderRadius: "999px",  // the start icon pulls 4px off the left padding
  borderWidth: "1px", borderStyle: "solid", borderColor: "hairlineStrong",
  bg: "transparent", color: "ink", textStyle: "ui", fontWeight: 600,
  cursor: "pointer", whiteSpace: "nowrap",
  _hover: { bg: "surface2" },
  _disabled: { color: "rgba(0,0,0,0.26)", cursor: "default", pointerEvents: "none" },
  "& svg": { display: "block" },
});
const ghostBtn = css({
  display: "inline-flex", alignItems: "center", justifyContent: "center",
  h: "34px", px: "12px", borderRadius: "999px", border: "none", bg: "transparent",
  color: "ink2", textStyle: "ui", fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap",
  _hover: { bg: "surface2" },
  _disabled: { color: "rgba(0,0,0,0.26)", cursor: "default", pointerEvents: "none" },
});

const pillRow = css({ display: "flex", flexWrap: "wrap", gap: "8px" });
const sizePill = css({
  h: "38px", px: "15px", borderRadius: "999px", cursor: "pointer",
  textStyle: "ui", fontWeight: 600,
  borderWidth: "1px", borderStyle: "solid", borderColor: "hairlineStrong",
  bg: "surface", color: "ink2",
  transition: "background .12s, border-color .12s, color .12s",
  _hover: { borderColor: "accent", color: "ink" },
  "&[data-on]": { borderColor: "transparent", bg: "#000", color: "#fff", _hover: { borderColor: "transparent", color: "#fff" } },
});

function SizePills({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className={pillRow}>
      {CLIENT_SIZES.map(o => {
        const on = value === o;
        return (
          <button key={o} type="button" onClick={() => onChange(o)} className={sizePill} data-on={on ? "" : undefined}>
            {o}
          </button>
        );
      })}
    </div>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const pageStack = css({ display: "flex", flexDirection: "column", gap: "18px" });
const skeletonCard = css({
  bg: "surface", borderWidth: "1px", borderStyle: "solid", borderColor: "hairline",
  borderRadius: "card", p: "24px",
});
const skeletonTitle = css({ mb: "16px" });
const headRow = css({ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "12px" });
const headTitle = css({ textStyle: { base: "heading", md: "stat" }, fontWeight: 600 });
const headSub = css({ textStyle: "ui", color: "ink2" });
const saveGroup = css({ display: "flex", alignItems: "center", gap: "10px", flex: "none" });
const unsavedTag = css({ display: { base: "none", sm: "inline-flex" }, alignItems: "center", gap: "7px", textStyle: "meta", color: "pendingText" });
const unsavedDot = css({ w: "8px", h: "8px", borderRadius: "50%", bg: "pending" });

const identityCard = css({
  bg: "surface", borderWidth: "1px", borderStyle: "solid", borderColor: "hairline",
  borderRadius: "card", p: { base: "18px", md: "22px" },
});
const identityRow = css({ display: "flex", alignItems: "center", gap: "18px" });
const avatarWrap = css({ position: "relative" });
const uploadingOverlay = css({
  position: "absolute", inset: 0, borderRadius: "50%", bg: "rgba(0,0,0,0.5)",
  display: "flex", alignItems: "center", justifyContent: "center",
});
const identityName = css({ textStyle: { base: "lead", md: "title" }, fontWeight: 600 });
const identitySub = css({ textStyle: "ui", color: "ink2" });
const identityActions = css({ display: "flex", gap: "9px", mt: "12px" });
const detailsGrid = css({ display: "grid", gridTemplateColumns: { base: "1fr", sm: "1fr 1fr" }, gap: "16px" });
const sizeBlock = css({ mt: "16px" });
const tailSpacer = css({ h: "4px" });

interface ProfileForm {
  company_name: string;
  industry_id: number | "";
  /** An industry the client typed because it is not in the list. Never set together with industry_id. */
  industry_other: string;
  company_size: ClientProfileRequest["company_size"] | "";
  location: string;
  website: string;
  about: string;
}

function formFromProfile(profile: ClientProfile | null | undefined): ProfileForm {
  return {
    company_name: profile?.company_name || "",
    industry_id: profile?.industry_id || "",
    industry_other: profile?.industry_other || "",
    company_size: profile?.company_size || "",
    location: profile?.location || "",
    website: profile?.website || "",
    about: profile?.about || "",
  };
}

export default function ProfileContent() {
  const { user, refreshUser, loading: authLoading } = useAuth();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState<ProfileForm>(() => formFromProfile(user?.client_profile));

  const [industries, setIndustries] = useState<Industry[]>([]);
  const [loadingIndustries, setLoadingIndustries] = useState(true);
  const [saving, setSaving] = useState(false);
  // A logo picked or removed here is only a preview until Save changes.
  const [pendingAvatar, setPendingAvatar] = useState<{ file: File; url: string } | null>(null);
  const [pendingAvatarRemove, setPendingAvatarRemove] = useState(false);
  const photoChanged = pendingAvatar !== null || pendingAvatarRemove;
  useEffect(() => () => {
    if (pendingAvatar) URL.revokeObjectURL(pendingAvatar.url);
  }, [pendingAvatar]);

  useEffect(() => {
    const loadIndustries = async () => {
      try {
        const data = await api.getIndustries();
        setIndustries(data);
      } catch (error) {
        console.error("Failed to load industries:", error);
      } finally {
        setLoadingIndustries(false);
      }
    };
    loadIndustries();
  }, []);

  useEffect(() => {
    if (user?.client_profile) setFormData(formFromProfile(user.client_profile));
  }, [user?.client_profile]);

  // "Unsaved" means the form differs from what is stored. It is worked out, not
  // flagged by change events: the industry field reports its value while it fills
  // itself in on load, which used to mark an untouched form as unsaved.
  const saved = formFromProfile(user?.client_profile);
  const formChanged = !!user?.client_profile && (Object.keys(saved) as (keyof ProfileForm)[]).some(key => String(formData[key]).trim() !== String(saved[key]).trim());
  const hasUnsavedChanges = formChanged || photoChanged;

  const handleInputChange = (field: string, value: string | number) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  // Typing filters the list; text that names a listed industry picks it, anything else is kept as typed.
  const handleIndustryChange = (text: string | null) => {
    // The field also reports its value while the list is still loading; that is not an edit.
    if (loadingIndustries) return;
    const typed = (text ?? "").trim();
    const listed = industries.find(i => (i.name ?? "").toLowerCase() === typed.toLowerCase());
    setFormData(prev => ({ ...prev, industry_id: listed ? listed.id : "", industry_other: listed ? "" : (text ?? "") }));
  };

  const handleSaveChanges = async () => {
    setSaving(true);
    try {
      if (pendingAvatar) {
        await api.uploadProfileImage(pendingAvatar.file);
        setPendingAvatar(null);
      } else if (pendingAvatarRemove) {
        await api.deleteProfileImage();
        setPendingAvatarRemove(false);
      }
      if (user?.client_profile && formChanged) {
        // Send cleared fields as null (not undefined) — undefined keys are dropped
        // from the JSON body, so the API would silently keep the old value.
        const website = formData.website.trim();
        const requestData: ClientProfileRequest = {
          company_name: formData.company_name || null,
          industry_id: formData.industry_id ? Number(formData.industry_id) : null,
          industry_other: formData.industry_other.trim() || null,
          company_size: formData.company_size || null,
          location: formData.location || null,
          website: website && !/^[a-z][a-z0-9+.-]*:\/\//i.test(website) ? `https://${website}` : website || null,
          about: formData.about || null,
        };
        await api.updateClientProfile(user.client_profile.id, requestData);
      }
      await refreshUser();
      toast.success("Profile updated successfully!");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to update profile";
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/gif", "image/webp"];
    if (!allowedTypes.includes(file.type)) {
      toast.error("Invalid file type. Please upload JPG, PNG, GIF, or WebP.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("File size must be less than 5MB.");
      return;
    }
    setPendingAvatar({ file, url: URL.createObjectURL(file) });
    setPendingAvatarRemove(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleDeleteImage = () => {
    setPendingAvatar(null);
    setPendingAvatarRemove(true);
  };

  const handleUndoImage = () => {
    setPendingAvatar(null);
    setPendingAvatarRemove(false);
  };

  if (authLoading) {
    return (
      <div className={pageStack}>
        {[0, 1, 2].map(i => (
          <div key={i} className={skeletonCard}>
            <Skeleton variant="text" width={160} height={22} className={skeletonTitle} />
            <Skeleton variant="rect" height={44} style={{ borderRadius: "10px" }} />
          </div>
        ))}
      </div>
    );
  }

  if (!user) {
    return <div><Alert tone="warning">Please log in to view your profile.</Alert></div>;
  }

  const industryName = industries.find(i => i.id === formData.industry_id)?.name || formData.industry_other.trim() || undefined;

  return (
    <div className={pageStack}>
      {/* Heading + inline save */}
      <div className={headRow}>
        <div className={css({ minW: 0 })}>
          <p className={headTitle}>Company profile</p>
          <p className={headSub}>How freelancers see your business when you hire.</p>
        </div>
        {hasUnsavedChanges && (
          <div className={saveGroup}>
            <span className={unsavedTag}>
              <span className={unsavedDot} />Unsaved
            </span>
            <button type="button" onClick={handleSaveChanges} disabled={saving} className={primaryBtn}>
              {saving ? <Spinner size={18} style={{ color: "white" }} /> : "Save changes"}
            </button>
          </div>
        )}
      </div>

      {/* Identity */}
      <div className={identityCard}>
        <div className={identityRow}>
          <div className={avatarWrap}>
            <ProfileAvatar name={formData.company_name || user.name} src={pendingAvatar?.url ?? (pendingAvatarRemove ? null : user.avatar_url)} size={76} />
            {saving && photoChanged && (
              <div className={uploadingOverlay}>
                <Spinner size={20} style={{ color: "white" }} />
              </div>
            )}
            <input type="file" ref={fileInputRef} accept="image/jpeg,image/jpg,image/png,image/gif,image/webp" style={{ display: "none" }} onChange={handleImageUpload} />
          </div>
          <div className={css({ flex: 1, minW: 0 })}>
            <p className={identityName}>{formData.company_name || "Your company"}</p>
            <p className={identitySub}>
              {industryName || formData.location ? [industryName, formData.location].filter(Boolean).join(" · ") : "Add a logo and details below"}
            </p>
            <div className={identityActions}>
              <button type="button" onClick={() => fileInputRef.current?.click()} disabled={saving} className={secBtn}>
                <Camera size={15} />Change
              </button>
              {photoChanged ? (
                <button type="button" onClick={handleUndoImage} disabled={saving} className={ghostBtn}>Undo</button>
              ) : user.avatar_url ? (
                <button type="button" onClick={handleDeleteImage} disabled={saving} className={ghostBtn}>Remove</button>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {/* Company details */}
      <SectionCard icon={<Building2 size={19} />} title="Company details">
        <div className={detailsGrid}>
          <Field label="Company name"><TextInput value={formData.company_name} onChange={v => handleInputChange("company_name", v)} placeholder="e.g. Brown Coffee Roastery" /></Field>
          <Field label="Industry"><AutocompleteInput freeSolo value={industryName ?? null} onChange={handleIndustryChange} options={industries.map(i => i.name ?? "").filter(Boolean)} placeholder="Search, or type your own" disabled={loadingIndustries} /></Field>
          <Field label="Location"><TextInput value={formData.location} onChange={v => handleInputChange("location", v)} placeholder="City, Country" startIcon={<MapPin size={16} className={css({ color: "ink3" })} />} /></Field>
          <Field label="Website" optional><TextInput value={formData.website} onChange={v => handleInputChange("website", v)} placeholder="yourcompany.com" startIcon={<Globe size={16} className={css({ color: "ink3" })} />} /></Field>
        </div>
        <div className={sizeBlock}>
          <Field label="Company size"><SizePills value={formData.company_size || ""} onChange={v => handleInputChange("company_size", v)} /></Field>
        </div>
      </SectionCard>

      {/* About */}
      <SectionCard icon={<Pencil size={19} />} title="About the company">
        <Field label="About" hint="A short intro helps freelancers understand who they'd be working with.">
          <RichTextEditor value={formData.about} onChange={html => handleInputChange("about", html)} placeholder="Describe your company, what you do, and what you hire for…" minHeight={110} />
        </Field>
      </SectionCard>

      {/* Verification */}
      <SectionCard icon={<Shield size={19} />} title="Verification" hint="Verified clients get faster responses from top freelancers.">
        <VerifyRow icon={<IdCard size={20} />} title="Identity (ID)" sub={user.is_verified_id ? "Government ID confirmed" : "Upload a government ID to get verified"} verified={!!user.is_verified_id} onVerify={() => router.push("/dashboard/kyc")} />
        <VerifyRow icon={<Phone size={20} />} title="Phone number" sub={user.is_verified_phone ? user.telephone || "Phone verified" : "Confirm your phone number"} verified={!!user.is_verified_phone} onVerify={() => router.push("/settings")} />
      </SectionCard>

      <div className={tailSpacer} />
    </div>
  );
}

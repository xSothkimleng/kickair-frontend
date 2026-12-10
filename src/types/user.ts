// User and Authentication types

export interface Education {
  facility: string;     // School/University name
  studies: string;      // Degree/Field of study
}

export interface Certificate {
  title: string;   // Certificate name
  source: string;  // Issuing organization
  file_url?: string | null;  // optional proof (PDF/image)
  file_name?: string | null;
}

export interface PortfolioImage {
  id: number;
  file_url: string;
  sort_order: number;
}

export interface PortfolioItem {
  id: number;
  title: string;
  description: string | null;
  project_url: string | null;
  completed_on: string | null;
  sort_order: number;
  images: PortfolioImage[];
  created_at: string;
}

export interface LanguageWithProficiency {
  id: number;
  name: string;
  proficiency: 'basic' | 'conversational' | 'fluent' | 'native';
}

export interface Language {
  id: number;
  name: string;
}

export interface Expertise {
  id: number;
  expertise_name: string;
}

export interface Industry {
  id: number;
  name: string;
}

// Minimal service shape returned inside a FreelancerProfile response
// (avoids circular dependency with service.ts)
export interface FreelancerProfileServicePricingOption {
  id: number;
  service_id: number;
  title: string;
  description: string | null;
  price: string;
  price_raw: number;
  revisions: number | null;
  delivery_time: number | null;
  created_at: string;
  updated_at: string;
}

export interface FreelancerProfileService {
  id: number;
  freelancer_profile_id: number;
  category_id: number | null;
  title: string;
  description: string | null;
  search_tags: string[] | null;
  location: string | null;
  orders_count: number;
  rating_average: string | null;
  rating_count: number;
  faqs: Array<{ question: string; answer: string }> | null;
  created_at: string;
  updated_at: string;
  pricing_options?: FreelancerProfileServicePricingOption[];
  feature_image?: { file_url: string } | null;
  media?: Array<{ file_url: string }>;
  category?: { id: number; category_name: string; name?: string } | null;
  freelancer_profile?: { user?: { name: string; avatar_url: string | null } | null } | null;
}

export interface FreelancerProfile {
  id: number;
  user_id: number;
  tagline: string | null;
  about: string | null;
  location: string | null;
  educations: Education[] | null;
  certificates: Certificate[] | null;
  created_at: string;
  updated_at: string;
  rating_average: string | null;
  rating_count: number;
  completed_orders_count: number;
  level?: string;
  user?: User;
  expertises?: Expertise[];
  languages?: LanguageWithProficiency[];
  services?: FreelancerProfileService[];
  portfolio_items?: PortfolioItem[];
}

export interface ClientProfile {
  id: number;
  user_id: number;
  company_name: string | null;
  industry_id: number | null;
  /** The client's own wording when their industry is not in the list. */
  industry_other?: string | null;
  company_size: '1-10' | '11-50' | '51-200' | '201-500' | '500+' | null;
  location: string | null;
  website: string | null;
  about: string | null;
  created_at: string;
  updated_at: string;
  user?: User;
  industry?: Industry;
}

export type KycStatus = 'pending' | 'approved' | 'rejected';

// Document type the user verified with. null on legacy submissions made before the revamp.
export type KycDocumentType = 'national_id' | 'passport' | 'drivers_license';

export interface IdentityVerification {
  id: number;
  status: KycStatus;
  admin_note: string | null;
  document_type: KycDocumentType | null;
  id_document_url: string | null;
  id_document_back_url: string | null;
  selfie_url: string | null;
  submitted_at: string;
  reviewed_at: string | null;
}

export interface AdminKycSubmission extends IdentityVerification {
  user: {
    id: number;
    name: string;
    email: string | null;
    telephone: string | null;
    avatar_url: string | null;
    is_freelancer: boolean;
    is_client: boolean;
  };
}

export interface User {
  id: number;
  name: string;
  email: string;
  telephone: string | null;
  avatar_url: string | null;
  is_verified_phone: boolean;
  is_verified_id: boolean;
  kyc_status?: KycStatus | null;
  email_verified_at: string | null;
  /** Only on your own account. False when it was created with Google and no password has been set yet. */
  has_password?: boolean;
  /** Only on your own account. Set while it is switched off; the site shows the account wall. */
  deactivated_at?: string | null;
  /** Only on your own account. When a requested deletion wipes it (30 days after asking), unless restored. */
  deletion_due_at?: string | null;
  /** Only on your own account. Set while it is suspended or banned; the site shows the restriction wall (13.3). */
  restriction?: UserRestriction | null;
  created_at?: string;
  is_freelancer: boolean;
  is_client: boolean;
  is_admin: boolean;
  freelancer_profile?: FreelancerProfile | null;
  client_profile?: ClientProfile | null;
}

export interface RegisterData {
  name: string;
  email: string;
  password: string;
  password_confirmation: string;
  is_client: boolean;
  is_freelancer: boolean;
  telephone?: string;
  avatar_url?: string;
}

export interface EmailRegisterData {
  name: string;
  email: string;
  password: string;
  password_confirmation: string;
  is_client: boolean;
  is_freelancer: boolean;
}

export interface PhoneRegisterData {
  name: string;
  phone: string;
  code: string;
  password: string;
  password_confirmation: string;
  is_client: boolean;
  is_freelancer: boolean;
}

// Answer to a phone-code request. `delivered: false` means the number is not linked
// to the KickAir Telegram bot yet: show `bot_url`; the code arrives in Telegram as
// soon as the user shares their contact there, with no second request needed.
export interface PhoneOtpDelivery {
  delivered: boolean;
  bot_url: string | null;
}

// Request types for profile updates
export interface FreelancerProfileRequest {
  tagline?: string;
  about?: string;
  location?: string;
  educations?: Education[];
  certificates?: Certificate[];
  expertise_ids?: number[];
  languages?: { language_id: number; proficiency: 'basic' | 'conversational' | 'fluent' | 'native' }[];
}

export interface ClientProfileRequest {
  company_name?: string | null;
  industry_id?: number | null;
  industry_other?: string | null;
  company_size?: '1-10' | '11-50' | '51-200' | '201-500' | '500+' | null;
  location?: string | null;
  website?: string | null;
  about?: string | null;
}

// Pagination types for freelancer profile list
export interface FreelancerProfilesListResponse {
  status: string;
  message: string;
  data: FreelancerProfile[];
  links?: {
    first: string | null;
    last: string | null;
    prev: string | null;
    next: string | null;
  };
  meta?: {
    current_page: number;
    from: number | null;
    last_page: number;
    per_page: number;
    to: number | null;
    total: number;
  };
}

/** An open order a suspended or banned person may still finish. */
export interface RestrictedOpenOrder {
  id: number;
  title: string | null;
  status: string;
  /** Which side of the order this person is on: picks the client or freelancer order page. */
  role: "client" | "freelancer";
}

/**
 * A suspension or ban (13.3). "finishing": they may still finish their open orders;
 * "locked": only the wall. A suspension's days start at the lock-out, so `ends_at`
 * is set only then (null with days = until an admin lifts it).
 */
export interface UserRestriction {
  kind: "suspended" | "banned";
  reason: string | null;
  stage: "finishing" | "locked";
  days: number | null;
  ends_at: string | null;
  open_orders: RestrictedOpenOrder[];
  money: { available: number; held: number; withdrawal_waiting: number } | null;
}

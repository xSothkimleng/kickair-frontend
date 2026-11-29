// Types matching the API response structure
// Import profile types from user.ts to avoid duplication
import { FreelancerProfile, ClientProfile } from "./user";

export interface ServiceUser {
  id: number;
  name: string;
  email: string;
  avatar_url: string | null; // Full URL to image
}

// Re-export profile types for backward compatibility
export type { FreelancerProfile, ClientProfile };

export interface ServiceCategory {
  id: number;
  parent_id?: number | null;
  category_name: string;
  name?: string;
  slug?: string | null;
  sort_order?: number;
  is_active: boolean;
  /** The "Something else" group: listings that fit no group land here with the owner's label. */
  is_catch_all?: boolean;
  parent?: ServiceCategory | null;
  children?: ServiceCategory[];
  created_at?: string;
  updated_at?: string;
}

export type PricingTierSlot = "basic" | "standard" | "premium";

export interface PricingOption {
  id: number;
  service_id: number;
  /** Which of the three slots this option fills. New saves title it Basic / Standard / Premium; older ones may carry a custom title. */
  tier?: PricingTierSlot | null;
  title: string;
  description: string;
  price: string;
  price_raw: string | number; // API returns string e.g. "11.00"
  revisions: string | number; // API returns string e.g. "1", "Unlimited"
  delivery_time: string | number; // API returns string e.g. "3 days"
  created_at: string;
  updated_at: string;
}

export interface ServiceReviewUser {
  id: number;
  name: string;
  avatar_url: string | null;
}

export interface ServiceReviewClientProfile {
  id: number;
  user_id: number;
  user: ServiceReviewUser;
}

export interface ServiceReview {
  id: number;
  order_id: number;
  rating: number;
  comment: string | null;
  created_at: string;
  pricing_option: Pick<PricingOption, "id" | "title"> | null; // null when the review came from a custom order
  client_profile: ServiceReviewClientProfile;
}

export interface ServiceMedia {
  id: number;
  file_url: string;
  file_type: "image" | "video" | "pdf";
  file_name: string;
  file_size: number;
  mime_type: string;
  sort_order: number;
  created_at: string;
}

// Temporary upload types (for upload-before-create flow)
export interface UploadToken {
  upload_token: string;
  expires_at: string;
}

export interface TemporaryUpload {
  id: number;
  upload_token: string;
  file_url: string;
  file_type: "image" | "video" | "pdf";
  file_name: string;
  file_size: number;
  sort_order: number;
}

export interface ServiceFAQ {
  question: string;
  answer: string;
}

export interface Service {
  id: number;
  status: "draft" | "active" | "pending_review" | "rejected" | "disabled";
  rejection_reason?: string | null;
  freelancer_profile_id: number;
  category_id: number | null;
  /** The owner's own words when filed on a group without a fitting subcategory. */
  category_label?: string | null;
  /** The subcategory typed for a typed category (a label on the catch-all group). */
  subcategory_label?: string | null;
  title: string;
  description: string | null;
  search_tags: string[] | null;
  location: string | null;
  orders_count: number;
  rating_average: string | null;
  rating_count: number;
  faqs: ServiceFAQ[] | null;
  custom_orders_enabled?: boolean;
  custom_min_budget?: number | null;
  custom_hourly_rate?: number | null;
  custom_instructions?: string | null;
  // The viewing client's own open custom order for this service, if any (else null).
  my_active_custom_order?: { id: number; status: string } | null;
  /** Admins only: the listing as it was last approved, to compare with an edit under review. */
  approved_snapshot?: Partial<Service> | null;
  approved_at?: string | null;
  created_at: string;
  updated_at: string;
  feature_image_id: number | null;
  feature_image: ServiceMedia | null;
  freelancer_profile?: FreelancerProfile;
  category?: ServiceCategory;
  pricing_options?: PricingOption[];
  media?: ServiceMedia[];
  reviews?: ServiceReview[];
}

// API Response types
export interface PaginationLinks {
  first: string | null;
  last: string | null;
  prev: string | null;
  next: string | null;
}

export interface PaginationMeta {
  current_page: number;
  from: number | null;
  last_page: number;
  per_page: number;
  to: number | null;
  total: number;
}

export interface ServicesListResponse {
  status: string;
  message: string;
  data: Service[];
  links: PaginationLinks;
  meta: PaginationMeta;
}

export interface ServiceDetailResponse {
  status: string;
  message: string;
  data: Service;
}

// Request types for creating/updating services
export interface CreatePricingOptionRequest {
  id?: number; // present when editing an existing tier — backend upserts in place
  tier: PricingTierSlot;
  title: string;
  description?: string;
  price: number;
  revisions?: string;
  delivery_time?: string;
}

export interface CreateServiceRequest {
  category_id?: number | null;
  // The owner's own words, sent when category_id is a top-level group.
  category_label?: string | null;
  // The subcategory typed for a typed category.
  subcategory_label?: string | null;
  title: string;
  description: string;
  search_tags: string[];
  location: string;
  pricing_options: CreatePricingOptionRequest[];
  faqs?: ServiceFAQ[];
  custom_orders_enabled?: boolean;
  custom_min_budget?: number | null;
  custom_hourly_rate?: number | null;
  custom_instructions?: string | null;
  upload_token?: string; // Links temporary uploads to the new service
  save_as_draft?: boolean;
}

// Helper type for ServiceCard display
export interface ServiceCardData {
  id: number;
  title: string;
  category: string;
  freelancerName: string;
  freelancerAvatar: string;
  image: string;
  price: number;
  deliveryDays: number;
  ordersCount: number;
}
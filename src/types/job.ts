// Job Post + Proposal types

export type JobPostStatus = "draft" | "pending_review" | "open" | "in_progress" | "completed" | "cancelled" | "rejected";
export type ProposalStatus = "pending" | "accepted" | "rejected" | "withdrawn";

export interface JobCategory {
  id: number;
  category_name: string;
  is_catch_all?: boolean;
}

export interface JobSkill {
  id: number;
  expertise_name: string;
}

export interface JobMedia {
  id: number;
  file_url: string;
  file_type: "image" | "pdf" | string;
  file_name: string;
  file_size: number;
  mime_type: string;
  sort_order: number;
  created_at: string;
}

export interface JobClientProfile {
  id: number;
  user_id: number;
  company_name: string | null;
  industry_id: number | null;
  company_size: string | null;
  location: string | null;
  website: string | null;
  about: string | null;
  created_at: string;
  updated_at: string;
  user: {
    id: number;
    name: string;
    email: string | null;
    telephone: string | null;
    avatar_url: string | null;
    is_verified_phone: boolean;
    is_verified_id: boolean;
    email_verified_at: string | null;
    created_at: string;
    is_freelancer: boolean;
    is_client: boolean;
  };
}

export interface JobFreelancerProfile {
  id: number;
  user: {
    name: string;
    avatar_url: string | null;
  };
}

export interface JobPost {
  id: number;
  title: string;
  description: string;
  budget_min: string;
  budget_max: string;
  deadline: string;
  status: JobPostStatus;
  rejection_reason?: string | null;
  max_proposals: number;
  proposal_count: number;
  created_at: string;
  updated_at: string;
  category_id?: number | null;
  /** The client's own words when filed on a group without a fitting subcategory. */
  category_label?: string | null;
  /** The subcategory typed for a typed category (a label on the catch-all group). */
  subcategory_label?: string | null;
  category?: JobCategory | null;
  skills: JobSkill[];
  media: JobMedia[];
  client_profile: JobClientProfile;
  my_proposal?: Proposal | null;
}

export interface Proposal {
  id: number;
  job_post_id: number;
  freelancer_profile_id: number;
  price: string;
  timeline_days: number;
  cover_letter: string;
  status: ProposalStatus;
  /** The order an accepted proposal started. */
  order_id?: number | null;
  client_read_at: string | null;
  is_updated: boolean;
  created_at: string;
  updated_at: string;
  job_post?: JobPost;
  freelancer_profile?: JobFreelancerProfile;
}

export interface PaginatedResponse<T> {
  data: T[];
  links: {
    first: string | null;
    last: string | null;
    prev: string | null;
    next: string | null;
  };
  meta?: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
}

export interface CreateJobPostRequest {
  // Nullable fields may be empty while saving a draft; they're required to publish.
  category_id: number | null;
  // The client's own words, sent when category_id is a top-level group.
  category_label?: string | null;
  // The subcategory typed for a typed category.
  subcategory_label?: string | null;
  title: string;
  description: string | null;
  budget_min: number | null;
  budget_max: number | null;
  deadline: string | null;
  max_proposals?: number;
  skill_ids?: number[];
  upload_token?: string;
  // When true the post is kept private as a draft instead of being sent to admin review.
  save_as_draft?: boolean;
}

export type UpdateJobPostRequest = Partial<CreateJobPostRequest>;

export interface CreateProposalRequest {
  price: number;
  timeline_days: number;
  cover_letter: string;
}

export type UpdateProposalRequest = Partial<CreateProposalRequest>;

export type JobSort = "newest" | "budget_desc" | "budget_asc" | "deadline";

export interface JobPostFilters {
  search?: string;
  category_id?: number;
  /** Category groups; a group includes its subcategories (the API expands it). */
  category_ids?: number[];
  budget_min?: number;
  budget_max?: number;
  skill_ids?: number[];
  sort?: JobSort;
  page?: number;
}

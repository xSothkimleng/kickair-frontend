import type { CustomOrderOfferRound } from "./customOrder";
import { ClientProfile } from "./service";

export type OrderStatus =
  | "pending"
  | "active"
  | "late" // the deadline passed with no delivery; the client cancels or sets a new deadline
  | "delivered"
  | "revision_requested"
  | "disputed"
  | "completed"
  | "cancelled";

/** A job order's job post and hired proposal, for the order record (10.6c). */
export interface JobOrigin {
  job: { id: number; title: string; description: string | null; budget_min: string | number | null; budget_max: string | number | null; deadline: string | null; created_at: string };
  proposal: { id: number; price: string | number; timeline_days: number | null; cover_letter: string | null; created_at: string };
}

export interface EvidenceFile {
  url: string;
  file_name: string;
  file_type: "image" | "pdf";
}

/** How an admin closed a dispute. `continue` returns the order to the parties with feedback; the others end it. */
export type DisputeOutcome = "full_freelancer" | "partial" | "full_client" | "continue";

/** Who got what when a dispute ended. Present on resolved money outcomes, null after a "continue". */
export interface DisputeSettlement {
  order_total: number;
  /** The part of the order awarded to the freelancer, before the platform fee. */
  freelancer_share: number;
  platform_fee: number;
  freelancer_receives: number;
  client_refund: number;
  commission_rate: number;
}

export interface Dispute {
  id: number;
  order_id: number;
  /** Per-order number: disputes stack after a "continue" resolution (#1, #2, …). */
  sequence: number;
  opened_by_user_id: number;
  reason: string;
  status: "open" | "resolved";
  outcome: DisputeOutcome | null;
  partial_freelancer_amount: string | null;
  settlement?: DisputeSettlement | null;
  client_evidence: EvidenceFile[] | null;
  freelancer_evidence: EvidenceFile[] | null;
  client_statement: string | null;
  freelancer_statement: string | null;
  admin_note: string | null;
  resolved_at: string | null;
  created_at: string;
}

export interface AdminDispute {
  id: number;
  sequence: number;
  status: "open" | "resolved";
  outcome: DisputeOutcome | null;
  reason: string;
  client_evidence: EvidenceFile[] | null;
  freelancer_evidence: EvidenceFile[] | null;
  client_statement: string | null;
  freelancer_statement: string | null;
  admin_note: string | null;
  partial_freelancer_amount: string | null;
  settlement?: DisputeSettlement | null;
  resolved_at: string | null;
  opened_at: string;
  /** Which party raised it. */
  opened_by: "client" | "freelancer";
  order: {
    id: number;
    price: string;
    title: string;
    conversation_id: number | null;
    /** The buyer's optional checkout note. */
    client_note?: string | null;
    created_at?: string;
    delivery_history?: Array<{ note: string | null; attachments: Array<{ url: string; file_name: string; file_type: string }>; submitted_at: string }>;
    revision_history?: Array<{ note: string | null; requested_at: string }>;
    job_origin?: JobOrigin | null;
    /** Present for orders born from an accepted custom offer: the client's request + the accepted offer terms. */
    custom_order?: {
      id: number;
      description: string | null;
      budget: string | number | null;
      desired_timeline_days: number | null;
      attachments: string[];
      scope: string | null;
      total: string | number | null;
      delivery_days: number | null;
      revisions: number | null;
      offer_note: string | null;
      requested_at: string | null;
      offered_at: string | null;
      /** Every negotiation round, oldest first (empty for legacy offers). */
      offers?: CustomOrderOfferRound[];
    } | null;
  };
  client: {
    id: number;
    name: string;
    email: string;
    avatar_url: string | null;
  };
  freelancer: {
    id: number;
    name: string;
    email: string;
    avatar_url: string | null;
  };
  /** The order's newest dispute when it isn't this one (the parties came back after this was resolved). */
  newer_dispute?: {
    id: number;
    sequence: number;
    status: "open" | "resolved";
    opened_at: string;
  } | null;
  /** Prior disputes on the same order, oldest first. */
  earlier_disputes?: Array<{
    id: number;
    sequence: number;
    status: "open" | "resolved";
    outcome: DisputeOutcome | null;
    reason: string;
    admin_note: string | null;
    opened_at: string;
    resolved_at: string | null;
  }>;
}

export interface Review {
  id: number;
  order_id: number;
  rating: number;
  comment: string | null;
  /** Given by KickAir when the client did not review within the review window. */
  is_automatic?: boolean;
  created_at: string;
}

export interface OrderUser {
  id: number;
  name: string;
  email: string;
  telephone: string | null;
  avatar_url: string | null;
  is_verified_phone: boolean;
  is_verified_id: boolean;
  email_verified_at: string | null;
  created_at: string;
  is_freelancer: boolean;
  is_client: boolean;
}

export interface OrderFreelancerProfile {
  id: number;
  user_id: number;
  education: string | null;
  certification: string | null;
  created_at: string;
  updated_at: string;
  user: OrderUser;
}

export interface OrderCategory {
  id: number;
  category_name: string;
  created_at: string;
  updated_at: string;
}

export interface OrderService {
  id: number;
  freelancer_profile_id: number;
  category_id: number;
  title: string;
  description: string | null;
  search_tags: string[];
  location: string | null;
  orders_count: number;
  faqs: { question: string; answer: string }[];
  created_at: string;
  updated_at: string;
  freelancer_profile?: OrderFreelancerProfile;
  category?: OrderCategory;
}

export interface OrderPricingOption {
  id: number;
  service_id: number;
  title: string;
  description: string;
  price: string;
  price_raw: string;
  revisions: string;
  delivery_time: string;
  created_at: string;
  updated_at: string;
  service?: OrderService;
}

// Bug #13: new types for job-based order data
export interface OrderJobPost {
  id: number;
  title: string;
  description: string | null;
  category?: OrderCategory;
}

export interface OrderProposal {
  id: number;
  job_post_id: number;
  freelancer_profile_id: number;
  price: string;
  timeline_days: number;
  cover_letter: string;
  status: string;
  created_at: string;
  updated_at: string;
  job_post?: OrderJobPost;
  freelancer_profile?: OrderFreelancerProfile;
}

export interface Order {
  id: number;
  reference?: string; // human-readable id, e.g. "ORD-000123"
  client_profile_id: number;
  pricing_option_id: number | null;  // null for job-based orders
  proposal_id: number | null;        // null for service-based orders
  custom_order_id?: number | null;   // set for orders born from an accepted custom offer
  cancelled_by?: "client" | "freelancer" | "system" | null; // set only on cancelled orders
  custom_order?: {
    id: number;
    delivery_days: number | null;
    revisions: number | null;
    scope: string | null;
    description?: string | null;
    budget?: string | number | null;
    desired_timeline_days?: number | null;
    attachments?: string[];
    offer_note?: string | null;
    requested_at?: string | null;
    offered_at?: string | null;
    /** Every negotiation round, oldest first (empty for legacy offers). */
    offers?: CustomOrderOfferRound[];
  } | null;
  price: string | null;              // locked at creation time
  status: OrderStatus;
  delivery_note: string | null;
  /** The buyer's optional "Note for the freelancer" from checkout. */
  client_note?: string | null;
  delivery_attachments: Array<{ url: string; file_name: string; file_type: string }>;
  delivery_history?: Array<{ note: string | null; attachments: Array<{ url: string; file_name: string; file_type: string }>; submitted_at: string }>;
  revision_history?: Array<{ note: string | null; requested_at: string }>;
  revision_note: string | null;
  /** Revisions included in the order (null = no limit) and asked for so far. */
  revisions_allowed?: number | null;
  revisions_used?: number;
  /** When the latest delivery was submitted. */
  delivered_at?: string | null;
  /** Delivery deadline; null when no delivery days are known. */
  due_date?: string | null;
  late_at?: string | null;
  /** The freelancer's open request for more time. */
  extension_request?: { until: string; reason: string | null; requested_at: string | null } | null;
  /** Job orders: the job post and the hired proposal. */
  job_origin?: JobOrigin | null;
  /** Completed orders: last moment to review before the freelancer gets 5 stars automatically. */
  review_due_at?: string | null;
  /** Set only while the client's review is awaited: when the delivery is approved automatically. */
  auto_approve_at?: string | null;
  created_at: string;
  updated_at: string;
  review: Review | null;
  dispute: Dispute | null;
  client_profile?: ClientProfile;
  pricing_option?: OrderPricingOption;
  proposal?: OrderProposal;          // present for job-based orders
  service?: OrderService;            // present for service-based orders
  freelancer?: OrderFreelancerProfile;
  conversation_id?: number | null;
  /** The other party's suspension or ban while the order is open (13.3); only on the order page. */
  counterpart_restriction?: {
    role: "client" | "freelancer";
    kind: "suspended" | "banned";
    stage: "finishing" | "locked";
    ends_at: string | null;
  } | null;
}

export interface MyOrdersResponse {
  status: string;
  message: string;
  data: Order[];
}

export type OrderEventActorRole = "client" | "freelancer" | "admin" | "system" | null;

export interface OrderTimelineEvent {
  id: number;
  event_type: string;
  description: string;
  actor_role: OrderEventActorRole;
  /** Dispute evidence on "evidence submitted" (and files attached on "dispute opened"). */
  details?: { dispute_sequence?: number | null; statement?: string | null; files?: EvidenceFile[] } | null;
  created_at: string;
}

export interface CreateOrderRequest {
  pricing_option_id: number;
}

export interface CreateOrderResponse {
  status: string;
  message: string;
  data: Order;
}

export interface FreelancerOrdersResponse {
  status: string;
  message: string;
  data: Order[];
}

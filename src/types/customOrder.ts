// Custom orders — negotiated, off-menu work, paid as a one-time payment.
// (The milestone shape remains for legacy split orders; new offers send exactly one.)

export type CustomOrderStatus =
  | "pending"
  | "offered"
  | "accepted"
  | "declined"
  | "withdrawn"
  | "expired";

export type MilestoneStatus =
  | "upcoming"
  | "funded"
  | "in_progress"
  | "submitted"
  | "approved"
  | "released"
  | "cancelled";

export interface MilestoneDeliverable {
  url: string;
  file_name: string;
  file_type?: string | null;
}

export interface CustomOrderMilestone {
  id: number;
  seq: number;
  title: string;
  description: string | null;
  amount: number;
  due_days: number | null;
  status: MilestoneStatus;
  deliverables: MilestoneDeliverable[];
  submission_note: string | null;
  revision_note: string | null;
  funded_at: string | null;
  submitted_at: string | null;
  approved_at: string | null;
  released_at: string | null;
}

export interface CustomOrderEscrow {
  total_value: number;
  released_total: number;
  in_escrow_total: number;
  unfunded_remaining: number;
  percent_released: number;
}

export interface CustomOrderOffer {
  scope: string | null;
  total: number;
  delivery_days: number | null;
  revisions: number | null;
  note: string | null;
  is_split: boolean;
  expires_at: string | null;
  offered_at: string | null;
}

/** One round of the negotiation — the freelancer's offer, or a counter-offer from either side. */
export interface CustomOrderOfferRound {
  id: number;
  /** 1-based, in the order the rounds were sent. */
  round: number;
  sender_role: "client" | "freelancer";
  scope: string | null;
  total: number;
  delivery_days: number | null;
  revisions: number | null;
  note: string | null;
  /** The sender agreed to the other side's previous round as it stood. */
  accepts_previous: boolean;
  expires_at: string | null;
  created_at: string;
}

/** A client's counter-offer. Custom orders are paid once, so the terms are flat. */
export interface CounterCustomOfferRequest {
  scope: string;
  price: number;
  delivery_days: number;
  revisions: number | null;
  note: string | null;
}

export interface CustomOrder {
  id: number;
  status: CustomOrderStatus;
  /** 'order' — accepted offers run the regular order lifecycle; 'milestone' — legacy Workspace flow. */
  flow: "milestone" | "order";
  viewer_role: "client" | "freelancer" | null;
  budget: number;
  description: string;
  desired_timeline_days: number | null;
  attachments: string[];
  created_at: string;
  client_read_at: string | null;
  freelancer_read_at: string | null;
  service: { id: number | null; title: string | null };
  client: { id: number | null; name: string | null };
  /** `id` is the freelancer profile; `user_id` is the account, which conversations are started with. */
  freelancer: { id: number | null; user_id?: number | null; name: string | null };
  offer: CustomOrderOffer | null;
  /** Every round so far, oldest first. The last one is the offer on the table. */
  offers: CustomOrderOfferRound[];
  last_offer_by: "client" | "freelancer" | null;
  /** Whose move it is while an offer is on the table; null once the negotiation is over. */
  awaiting: "client" | "freelancer" | null;
  /** The freelancer agreed to the client's counter-offer: the client can only pay or decline. */
  terms_agreed?: boolean;
  /** Freelancer-initiated: no client request came first, so the first round opens the story. */
  is_direct?: boolean;
  milestones: CustomOrderMilestone[];
  escrow: CustomOrderEscrow;
  order: { id: number; status: string; conversation_id: number | null } | null;
}

export interface CreateCustomOrderRequest {
  budget: number;
  description: string;
  desired_timeline_days?: number | null;
  attachments?: string[];
}

export interface MilestoneInput {
  title: string;
  description?: string | null;
  amount: number;
  due_days?: number | null;
}

export interface SendCustomOfferRequest {
  offer_scope: string;
  offer_delivery_days: number;
  offer_revisions?: number | null;
  offer_note?: string | null;
  offer_expires_in_days?: number | null;
  is_split: boolean;
  milestones: MilestoneInput[];
}

/**
 * Freelancer-initiated custom order: the same offer shape sent directly to a
 * chosen client (no prior client request). The client still has to accept.
 */
export interface CreateDirectCustomOfferRequest extends SendCustomOfferRequest {
  service_id: number;
  client_user_id: number;
  description?: string | null;
}

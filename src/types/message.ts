export type MessageType = "text" | "file" | "system";

export interface MessageSender {
  id: number;
  name: string;
  avatar_url: string | null;
}

export interface Message {
  id: number;
  conversation_id: number;
  sender_id: number;
  sender: MessageSender;
  body: string;
  type: MessageType;
  file_url: string | null;
  file_name: string | null;
  is_mine: boolean;
  read_at: string | null;
  created_at: string;
}

export interface ConversationOrder {
  id: number;
  status: string;
  title: string;
  type: "service" | "job";
  created_at: string;
}

export interface ConversationParticipant {
  id: number;
  name: string;
  avatar_url: string | null;
}

export interface ConversationLatestMessage {
  body: string;
  type: MessageType;
  sender_id: number;
  created_at: string;
}

/** How a chat's tag reads: whose move it is, or how its newest order stands. */
export type ChatTone = "you" | "wait" | "active" | "warn" | "ok" | "off" | "danger";

export interface ConversationTag {
  label: string;
  tone: ChatTone;
  /** deal = an open custom order, order = an order still running, done = the newest order ended. */
  kind: "deal" | "order" | "done";
}

/** Computed by the API for the viewer: what the chat is about and where it stands. */
export interface ConversationSummary {
  about: string | null;
  tag: ConversationTag | null;
  open_deal_id: number | null;
  orders_count: number;
}

export interface Conversation {
  id: number;
  order_id: number | null;
  order: ConversationOrder | null;
  other_participant: ConversationParticipant;
  latest_message: ConversationLatestMessage | null;
  unread_count: number;
  created_at: string;
  summary?: ConversationSummary;
}

/** An order between the two people, as the chat's cards and details panel show it. */
export interface ConversationContextOrder {
  id: number;
  title: string | null;
  type: "service" | "job" | "custom";
  status: string;
  price: number;
  created_at: string;
  due_date: string | null;
  /** The viewer's side in this order (people with both roles can be either). */
  viewer_role: "client" | "freelancer";
  client_note: string | null;
}

export interface ConversationContextFile {
  id: number;
  name: string;
  url: string;
  sender_id: number;
  created_at: string;
}

export interface RequestableService {
  id: number;
  title: string;
  custom_min_budget: number | null;
  custom_instructions: string | null;
}

/** GET /api/conversations/{id}/context — everything around the messages. */
export interface ConversationContext {
  other: {
    id: number;
    name: string;
    avatar_url: string | null;
    is_freelancer: boolean;
    is_client: boolean;
    location: string | null;
    member_since: string;
    freelancer: null | { profile_id: number; rating_average: number | null; rating_count: number; completed_orders_count: number };
    request_services: RequestableService[];
  };
  viewer: { can_request: boolean; can_offer: boolean };
  orders: ConversationContextOrder[];
  deals: import("./customOrder").CustomOrder[];
  files: ConversationContextFile[];
}

/** An order lifecycle event shown inline in a conversation. */
export interface ConversationOrderEvent {
  id: number;
  order_id: number;
  order_title: string;
  event_type: string;
  description: string | null;
  actor_role: string | null;
  created_at: string;
}

export interface ConversationsResponse {
  data: Conversation[];
}

export interface MessagesResponse {
  data: Message[];
}

export interface SendMessageResponse {
  data: Message;
}

export interface MarkReadResponse {
  data: {
    marked_read: number;
  };
}
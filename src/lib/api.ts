import {
  User,
  RegisterData,
  EmailRegisterData,
  PhoneRegisterData,
  PhoneOtpDelivery,
  Language,
  Expertise,
  Industry,
  FreelancerProfile,
  PortfolioItem,
  ClientProfile,
  FreelancerProfileRequest,
  ClientProfileRequest,
  FreelancerProfilesListResponse,
  IdentityVerification,
  AdminKycSubmission,
} from "@/types/user";
import {
  JobPost,
  Proposal,
  PaginatedResponse,
  CreateJobPostRequest,
  UpdateJobPostRequest,
  CreateProposalRequest,
  UpdateProposalRequest,
  JobPostFilters,
} from "@/types/job";
import { ServiceCategory, Service } from "@/types/service";
import { AdminDispute, DisputeOutcome, Order, OrderStatus, OrderTimelineEvent } from "@/types/order";
import {
  CustomOrder,
  CreateCustomOrderRequest,
  SendCustomOfferRequest,
  CounterCustomOfferRequest,
  CreateDirectCustomOfferRequest,
} from "@/types/customOrder";

/** Fired on window when a request shows the signed-in account changed state (see request()). */
export const ACCOUNT_CHANGED_EVENT = "kickair:account-changed";

export class EmailUnverifiedError extends Error {
  constructor() {
    super("Your email address is not verified.");
    this.name = "EmailUnverifiedError";
  }
}
import { ClientDashboardData, FreelancerDashboardData, LevelStats } from "@/types/dashboard";
import { PaginatedNotificationsResponse } from "@/types/notification";
import { Review } from "@/types/order";

export interface ReviewClientProfile {
  id: number;
  user_id: number;
  user: {
    id: number;
    name: string;
    avatar_url: string | null;
  };
}

export interface FreelancerReview extends Review {
  client_profile: ReviewClientProfile;
}

export interface SubmitReviewRequest {
  rating: number;
  comment?: string;
}

export interface SubmitReviewResponse {
  data: Review & { client_profile: ReviewClientProfile };
  message: string;
}

export interface FreelancerReviewsResponse {
  data: FreelancerReview[];
  links: {
    first: string | null;
    last: string | null;
    prev: string | null;
    next: string | null;
  };
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
}

// lib/api.ts
const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
export interface FreelancerBrowseFilters {
  search?: string;
  locations?: string[];
  languages?: string[];
  expertises?: string[];
  sort?: "relevant" | "name_asc" | "name_desc";
}

export interface FreelancerFilterOptions {
  locations: string[];
  languages: string[];
  expertises: string[];
}

/**
 * What a sign-in returns. A switched-off account (deactivated, or waiting to be deleted)
 * still signs in: its `deactivated_at` is set and the site shows the account wall.
 */
export interface SignInResult {
  user: User;
}

const TOKEN_KEY = "auth_token";

const GENERIC_SERVER_ERROR = "Something went wrong on our end. Please try again.";
const NETWORK_ERROR = "Unable to reach the server. Check your connection and try again.";

// Translates an API error response into a message safe to show the user.
// Unexpected server failures (5xx) are masked behind a generic message while the
// real developer error is logged to the browser console only. Intentional 4xx
// errors (validation, auth, etc.) keep their server message — those are for the user.
function toUserFacingError(status: number, body: { message?: string; debug?: unknown; errors?: unknown }): Error {
  if (status >= 500) {
    console.error(`[API ${status}]`, body?.debug ?? body?.message ?? "Server error");
    return new Error(GENERIC_SERVER_ERROR);
  }
  // Keep the status and the API's `errors` payload on the error, for callers that act on a code.
  return Object.assign(new Error(body?.message || `Request failed (${status})`), { status, errors: body?.errors });
}

/** Why a service package can't be bought right now (see OrderController::purchaseProblem). */
export interface PurchaseBlock {
  code: "service_updating" | "service_unavailable" | "price_changed";
  message: string;
  old_price?: number;
  new_price?: number;
}

const PURCHASE_BLOCK_CODES = ["service_updating", "service_unavailable", "price_changed"];

/** The purchase problem carried by an order / check error, or null for any other error. */
export function purchaseBlock(err: unknown): PurchaseBlock | null {
  const errors = (err as { errors?: { code?: unknown } } | null)?.errors;
  if (!errors || typeof errors.code !== "string" || !PURCHASE_BLOCK_CODES.includes(errors.code)) return null;
  return { ...(errors as PurchaseBlock), message: (err as Error).message };
}

class ApiClient {
  getToken(): string | null {
    if (typeof window === "undefined") return null;
    return localStorage.getItem(TOKEN_KEY);
  }

  private setToken(token: string): void {
    localStorage.setItem(TOKEN_KEY, token);
  }

  clearToken(): void {
    if (typeof window === "undefined") return;
    localStorage.removeItem(TOKEN_KEY);
  }

  private async request(endpoint: string, options: RequestInit = {}) {
    const url = `${API_URL}${endpoint}`;
    const token = this.getToken();

    let response: Response;
    try {
      response = await fetch(url, {
        ...options,
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          ...(token && { Authorization: `Bearer ${token}` }),
          ...options.headers,
        },
      });
    } catch (networkErr) {
      console.error("[API network error]", networkErr);
      throw new Error(NETWORK_ERROR);
    }

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: "Request failed" }));
      if (response.status === 403 && error.message === "Your email address is not verified.") {
        throw new EmailUnverifiedError();
      }
      // The account changed under an open tab (suspended, banned, locked out, signed out
      // elsewhere): tell the sign-in provider to re-read it, so the right wall shows (13.3).
      if ((response.status === 403 && (error.code === "account_restricted" || error.code === "account_dormant")) || (response.status === 401 && token)) {
        if (response.status === 401) this.clearToken();
        if (typeof window !== "undefined") window.dispatchEvent(new Event(ACCOUNT_CHANGED_EVENT));
      }
      throw toUserFacingError(response.status, error);
    }

    return response.json();
  }

  // Returns the user object directly
  async login(email: string, password: string): Promise<User> {
    const response = await this.request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    this.setToken(response.data.token);
    return response.data.user;
  }

  // Returns the user object directly
  async register(data: RegisterData): Promise<User> {
    const response = await this.request("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(data),
    });
    this.setToken(response.data.token);
    return response.data.user;
  }

  async loginEmail(email: string, password: string): Promise<SignInResult> {
    const response = await this.request("/api/auth/login/email", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    this.setToken(response.data.token);
    return { user: response.data.user };
  }

  async loginPhone(telephone: string, password: string): Promise<SignInResult> {
    const response = await this.request("/api/auth/login/phone", {
      method: "POST",
      body: JSON.stringify({ telephone, password }),
    });
    this.setToken(response.data.token);
    return { user: response.data.user };
  }

  async registerEmail(data: EmailRegisterData): Promise<User> {
    const response = await this.request("/api/auth/register/email", {
      method: "POST",
      body: JSON.stringify(data),
    });
    this.setToken(response.data.token);
    return response.data.user;
  }

  async registerPhone(data: PhoneRegisterData): Promise<User> {
    const response = await this.request("/api/auth/register/phone", {
      method: "POST",
      body: JSON.stringify(data),
    });
    this.setToken(response.data.token);
    return response.data.user;
  }

  // Sign in / up with Google. `accessToken` is the Google OAuth access token from
  // Google Identity Services; `roles` carries the role pre-selected on the sign-up
  // page and only applies when this Google identity is brand new.
  async googleAuth(accessToken: string, roles?: { is_client?: boolean; is_freelancer?: boolean }): Promise<SignInResult> {
    const response = await this.request("/api/auth/google", {
      method: "POST",
      body: JSON.stringify({ access_token: accessToken, ...roles }),
    });
    this.setToken(response.data.token);
    return { user: response.data.user };
  }

  // Ask for a phone code. See PhoneOtpDelivery for what `delivered: false` means.
  async sendPhoneOtp(phone: string): Promise<PhoneOtpDelivery> {
    const response = await this.request("/api/auth/phone/send-otp", {
      method: "POST",
      body: JSON.stringify({ phone }),
    });
    return response.data;
  }

  // Phone accounts reset their password with a Telegram code instead of an emailed
  // link: request the code (same delivery answer as sendPhoneOtp), then submit it
  // together with the new password.
  async forgotPasswordPhone(phone: string): Promise<PhoneOtpDelivery> {
    const response = await this.request("/api/auth/forgot-password/phone", {
      method: "POST",
      body: JSON.stringify({ phone }),
    });
    return response.data;
  }

  async resetPasswordPhone(data: { phone: string; code: string; password: string; password_confirmation: string }): Promise<void> {
    await this.request("/api/auth/reset-password/phone", {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  // Enable the second account role (Start selling / Start hiring). No KYC gate.
  // Every row of a paged list (`{ data, meta }`), fetched 100 at a time. For lists the
  // page then filters and sorts itself (a user's own orders, their wallet history),
  // where showing only the first page would silently hide the rest.
  async getAllPages<T>(path: string): Promise<T[]> {
    const join = path.includes("?") ? "&" : "?";
    const rows: T[] = [];
    for (let page = 1; ; page++) {
      const response = await this.get(`${path}${join}per_page=100&page=${page}`);
      rows.push(...((response.data ?? []) as T[]));
      const lastPage = response.meta?.last_page ?? 1;
      if (page >= lastPage) return rows;
    }
  }

  // One order, for either of its two parties (anyone else gets a 404).
  async getOrder(orderId: number): Promise<Order> {
    const response = await this.get(`/api/orders/${orderId}`);
    return response.data;
  }

  // Switches the account off: the profile and listings leave the marketplace and every
  // session ends. Signing in again within 30 days brings it back. Refused (422) while
  // the user still has open orders.
  /** Asks whether a package can still be bought at this price, before any money moves. */
  async checkOrder(pricingOptionId: number, expectedPrice: number): Promise<void> {
    await this.post("/api/orders/check", { pricing_option_id: pricingOptionId, expected_price: expectedPrice });
  }

  async deactivateAccount(reason: string): Promise<void> {
    await this.post("/api/account/deactivate", { reason });
    this.clearToken();
  }

  /** Ask for the account to be deleted: switched off now, wiped after 30 days unless restored. */
  async deleteAccount(reason: string): Promise<{ deletion_due_at: string }> {
    const response = await this.post("/api/account/delete", { reason });
    this.clearToken();
    return response.data;
  }

  /** From the account wall: bring a deactivated (or deleting) account back. */
  async reactivateAccount(): Promise<User> {
    const response = await this.post("/api/account/reactivate", {});
    return response.data;
  }

  async enableRole(role: "client" | "freelancer"): Promise<User> {
    const response = await this.request("/api/account/enable-role", {
      method: "POST",
      body: JSON.stringify({ role }),
    });
    return response.data;
  }

  async updatePhone(phone: string, code: string): Promise<User> {
    const response = await this.request("/api/auth/phone/update", {
      method: "POST",
      body: JSON.stringify({ phone, code }),
    });
    return response.data;
  }

  async resendVerificationEmail(): Promise<void> {
    await this.request("/api/auth/email/resend", { method: "POST" });
  }

  // Public re-send by address (the expired-link screen, where nobody is signed in).
  async resendVerificationLink(email: string): Promise<void> {
    await this.request("/api/auth/email/resend-link", { method: "POST", body: JSON.stringify({ email }) });
  }

  // Add an email to an account that signed up with phone only. Sends a verification
  // link and returns the updated user. Backend rejects accounts that already have one.
  async addEmail(email: string): Promise<User> {
    const response = await this.request("/api/auth/add-email", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
    return response.data;
  }

  async logout(): Promise<void> {
    await this.request("/api/auth/logout", {
      method: "POST",
    });
    this.clearToken();
  }

  // Returns the user object directly
  async getUser(): Promise<User> {
    const response = await this.request("/api/auth/me");
    return response.data.user;
  }

  async updateUserProfile(data: { name?: string; email?: string }): Promise<User> {
    const response = await this.put("/api/auth/profile", data);
    return response.data;
  }

  /** Changes the password, or creates the first one on an account that has none (Google sign-up): then `current_password` is left out. */
  async changePassword(data: { current_password?: string; password: string; password_confirmation: string }): Promise<{ user: User; message: string }> {
    const response = await this.put("/api/auth/password", data);
    return { user: response.data, message: response.message };
  }

  async getSessions(): Promise<Array<{ id: number; name: string; last_used_at: string | null; created_at: string; current: boolean }>> {
    const response = await this.get("/api/auth/sessions");
    return response.data;
  }

  async revokeSession(tokenId: number): Promise<void> {
    await this.delete(`/api/auth/sessions/${tokenId}`);
  }

  async revokeOtherSessions(): Promise<void> {
    await this.delete("/api/auth/sessions/other");
  }

  async get(endpoint: string) {
    return this.request(endpoint, { method: "GET" });
  }

  async post(endpoint: string, data: unknown) {
    return this.request(endpoint, {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  async put(endpoint: string, data: unknown) {
    return this.request(endpoint, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  }

  async patch(endpoint: string, data: unknown) {
    return this.request(endpoint, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  }

  async delete(endpoint: string) {
    return this.request(endpoint, { method: "DELETE" });
  }

  async uploadFile(endpoint: string, file: File, fieldName: string = "file") {
    const url = `${API_URL}${endpoint}`;
    const token = this.getToken();

    const formData = new FormData();
    formData.append(fieldName, file);

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Accept: "application/json",
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: formData,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: "Upload failed" }));
      throw toUserFacingError(response.status, error);
    }

    return response.json();
  }

  // Upload file with additional form data fields (e.g., upload_token for temp uploads)
  async uploadFormData(endpoint: string, file: File, additionalFields: Record<string, string> = {}) {
    const url = `${API_URL}${endpoint}`;
    const token = this.getToken();

    const formData = new FormData();
    formData.append("file", file);

    // Add additional fields to the form data
    for (const [key, value] of Object.entries(additionalFields)) {
      formData.append(key, value);
    }

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Accept: "application/json",
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: formData,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: "Upload failed" }));
      throw toUserFacingError(response.status, error);
    }

    return response.json();
  }

  // Post a caller-built FormData body (multipart) — used for endpoints that mix
  // text fields with one or more file uploads (e.g. portfolio items).
  private async postMultipart(endpoint: string, formData: FormData) {
    const url = `${API_URL}${endpoint}`;
    const token = this.getToken();

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Accept: "application/json",
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: formData,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: "Request failed" }));
      throw toUserFacingError(response.status, error);
    }

    return response.json();
  }

  // ============================================
  // Profile Image Methods
  // ============================================

  async uploadProfileImage(file: File): Promise<User> {
    const response = await this.uploadFile("/api/auth/profile-image", file, "image");
    return response.data;
  }

  async deleteProfileImage(): Promise<User> {
    const response = await this.delete("/api/auth/profile-image");
    return response.data;
  }

  // ============================================
  // Reference Data Methods (Public - No Auth)
  // ============================================

  async getLanguages(): Promise<Language[]> {
    const response = await this.get("/api/languages");
    return response.data;
  }

  async getIndustries(): Promise<Industry[]> {
    const response = await this.get("/api/industries");
    return response.data;
  }

  async getExpertises(): Promise<Expertise[]> {
    const response = await this.get("/api/user-expertises");
    return response.data;
  }

  // Creates a new expertise (or returns the existing row on a case-insensitive match).
  async createExpertise(name: string): Promise<Expertise> {
    const response = await this.post("/api/user-expertises", { expertise_name: name });
    return response.data;
  }

  // ============================================
  // Freelancer Profile Methods
  // ============================================

  // Search, filters and sorting run on the API, so they cover every listed freelancer.
  async getFreelancerProfiles(page: number = 1, filters: FreelancerBrowseFilters = {}): Promise<FreelancerProfilesListResponse> {
    const params = new URLSearchParams({ page: String(page) });
    if (filters.search?.trim()) params.set("search", filters.search.trim());
    if (filters.sort) params.set("sort", filters.sort);
    for (const value of filters.locations ?? []) params.append("locations[]", value);
    for (const value of filters.languages ?? []) params.append("languages[]", value);
    for (const value of filters.expertises ?? []) params.append("expertises[]", value);
    return this.get(`/api/freelancer-profiles?${params}`);
  }

  // The values the Find Freelancers filters offer, across every listed freelancer.
  async getFreelancerFilterOptions(): Promise<FreelancerFilterOptions> {
    const response = await this.get("/api/freelancer-profiles/filters");
    return response.data;
  }

  async getFreelancerProfile(id: number): Promise<FreelancerProfile> {
    const response = await this.get(`/api/freelancer-profiles/${id}`);
    return response.data;
  }

  async createFreelancerProfile(data: FreelancerProfileRequest): Promise<FreelancerProfile> {
    const response = await this.post("/api/freelancer-profiles", data);
    return response.data;
  }

  async updateFreelancerProfile(id: number, data: FreelancerProfileRequest): Promise<FreelancerProfile> {
    const response = await this.put(`/api/freelancer-profiles/${id}`, data);
    return response.data;
  }

  async deleteFreelancerProfile(id: number): Promise<void> {
    await this.delete(`/api/freelancer-profiles/${id}`);
  }

  // ── Portfolio items ──────────────────────────────────────────────────────
  // Caller builds the FormData (title/description/project_url/completed_on +
  // images[] files; update also takes removed_image_ids[]).
  async createPortfolioItem(formData: FormData): Promise<PortfolioItem> {
    const response = await this.postMultipart("/api/portfolio-items", formData);
    return response.data;
  }

  async updatePortfolioItem(id: number, formData: FormData): Promise<PortfolioItem> {
    const response = await this.postMultipart(`/api/portfolio-items/${id}`, formData);
    return response.data;
  }

  async deletePortfolioItem(id: number): Promise<void> {
    await this.delete(`/api/portfolio-items/${id}`);
  }

  // Distinct education/certification values other freelancers have entered, for
  // the profile editor typeahead (merged with a curated seed list on the client).
  async getProfileSuggestions(): Promise<{ schools: string[]; degrees: string[]; cert_names: string[]; cert_issuers: string[] }> {
    const response = await this.get("/api/profile-suggestions");
    return response.data;
  }

  // ============================================
  // Client Profile Methods
  // ============================================

  async getClientProfile(id: number): Promise<ClientProfile> {
    const response = await this.get(`/api/client-profiles/${id}`);
    return response.data;
  }

  async createClientProfile(data: ClientProfileRequest): Promise<ClientProfile> {
    const response = await this.post("/api/client-profiles", data);
    return response.data;
  }

  async updateClientProfile(id: number, data: ClientProfileRequest): Promise<ClientProfile> {
    const response = await this.put(`/api/client-profiles/${id}`, data);
    return response.data;
  }

  async deleteClientProfile(id: number): Promise<void> {
    await this.delete(`/api/client-profiles/${id}`);
  }

  // ============================================
  // Dashboard Methods
  // ============================================

  async getClientDashboard(): Promise<ClientDashboardData> {
    const response = await this.get("/api/client-dashboard");
    return response.data;
  }

  async getFreelancerDashboard(): Promise<FreelancerDashboardData> {
    const response = await this.get("/api/freelancer-dashboard");
    return response.data;
  }

  async getLevelStats(): Promise<LevelStats> {
    const response = await this.get("/api/freelancer-dashboard/level");
    return response.data;
  }

  // ============================================
  // Review Methods
  // ============================================

  async submitReview(orderId: number, data: SubmitReviewRequest): Promise<SubmitReviewResponse> {
    return this.post(`/api/orders/${orderId}/review`, data);
  }

  async getFreelancerReviews(freelancerProfileId: number, page: number = 1): Promise<FreelancerReviewsResponse> {
    return this.get(`/api/freelancer-profiles/${freelancerProfileId}/reviews?page=${page}`);
  }

  // ============================================
  // Reference Data — Service Categories
  // ============================================

  // The category tree: aisles (top-level) each with a `children` array of shelves.
  async getCategoryTree(): Promise<ServiceCategory[]> {
    const response = await this.get("/api/service-categories");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const norm = (c: any): ServiceCategory => ({
      ...c,
      name: c.name ?? c.category_name,
      children: Array.isArray(c.children) ? c.children.map(norm) : [],
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (response.data as any[]).map(norm);
  }

  // Flattened list of every category (aisles + shelves). Kept for the legacy flat
  // dropdowns/filters; the create forms use getCategoryTree() for the grouped picker.
  async getServiceCategories(): Promise<ServiceCategory[]> {
    const tree = await this.getCategoryTree();
    const flat: ServiceCategory[] = [];
    tree.forEach(aisle => {
      flat.push(aisle);
      (aisle.children ?? []).forEach(shelf => flat.push(shelf));
    });
    return flat;
  }

  // ============================================
  // Job Post Methods (Public)
  // ============================================

  async getJobPosts(filters: JobPostFilters = {}): Promise<PaginatedResponse<JobPost>> {
    const params = new URLSearchParams();
    if (filters.search?.trim()) params.set("search", filters.search.trim());
    if (filters.category_id) params.set("category_id", String(filters.category_id));
    filters.category_ids?.forEach(id => params.append("category_ids[]", String(id)));
    if (filters.sort && filters.sort !== "newest") params.set("sort", filters.sort);
    // A range typed the wrong way round (min above max) still means that range.
    const swapped = !!filters.budget_min && !!filters.budget_max && filters.budget_min > filters.budget_max;
    const budgetMin = swapped ? filters.budget_max : filters.budget_min;
    const budgetMax = swapped ? filters.budget_min : filters.budget_max;
    if (budgetMin) params.set("budget_min", String(budgetMin));
    if (budgetMax) params.set("budget_max", String(budgetMax));
    if (filters.skill_ids?.length) {
      filters.skill_ids.forEach(id => params.append("skill_ids[]", String(id)));
    }
    if (filters.page && filters.page > 1) params.set("page", String(filters.page));
    const query = params.toString();
    return this.get(`/api/job-posts${query ? `?${query}` : ""}`);
  }

  async getJobPost(id: number): Promise<JobPost> {
    const response = await this.get(`/api/job-posts/${id}`);
    return response.data;
  }

  // ============================================
  // Job Post Methods (Client)
  // ============================================

  async createJobPost(data: CreateJobPostRequest): Promise<JobPost> {
    const response = await this.post("/api/job-posts", data);
    return response.data;
  }

  async updateJobPost(id: number, data: UpdateJobPostRequest): Promise<JobPost> {
    const response = await this.put(`/api/job-posts/${id}`, data);
    return response.data;
  }

  async deleteService(id: number): Promise<void> {
    await this.delete(`/api/services/${id}`);
  }

  async deleteJobPost(id: number): Promise<void> {
    await this.delete(`/api/job-posts/${id}`);
  }

  // Publish a draft → sends it to admin review. Enforces the publish gate (KYC,
  // optionally a verified email + phone); throws with the gate message if blocked.
  async publishService(id: number): Promise<Service> {
    const response = await this.post(`/api/services/${id}/publish`, {});
    return response.data;
  }

  async publishJobPost(id: number): Promise<JobPost> {
    const response = await this.post(`/api/job-posts/${id}/publish`, {});
    return response.data;
  }

  async getClientJobPosts(page: number = 1): Promise<PaginatedResponse<JobPost>> {
    return this.get(`/api/client/job-posts?page=${page}`);
  }

  // ============================================
  // Proposal Methods (Freelancer)
  // ============================================

  async submitProposal(jobPostId: number, data: CreateProposalRequest): Promise<Proposal> {
    const response = await this.post(`/api/job-posts/${jobPostId}/proposals`, data);
    return response.data;
  }

  async updateProposal(proposalId: number, data: UpdateProposalRequest): Promise<Proposal> {
    const response = await this.put(`/api/proposals/${proposalId}`, data);
    return response.data;
  }

  async withdrawProposal(proposalId: number): Promise<Proposal> {
    const response = await this.post(`/api/proposals/${proposalId}/withdraw`, {});
    return response.data;
  }

  async getFreelancerProposals(page: number = 1): Promise<PaginatedResponse<Proposal>> {
    return this.get(`/api/freelancer/proposals?page=${page}`);
  }

  // ============================================
  // Proposal Methods (Client)
  // ============================================

  async getJobProposals(jobPostId: number, page: number = 1): Promise<PaginatedResponse<Proposal>> {
    return this.get(`/api/job-posts/${jobPostId}/proposals?page=${page}`);
  }

  async getProposal(proposalId: number): Promise<Proposal> {
    const response = await this.get(`/api/proposals/${proposalId}`);
    return response.data;
  }

  async approveProposal(proposalId: number, clientNote?: string | null): Promise<Order> {
    const response = await this.post(`/api/proposals/${proposalId}/approve`, clientNote ? { client_note: clientNote } : {});
    return response.data;
  }

  async rejectProposal(proposalId: number): Promise<Proposal> {
    const response = await this.post(`/api/proposals/${proposalId}/reject`, {});
    return response.data;
  }

  // ============================================
  // Upload Token
  // ============================================

  async getUploadToken(): Promise<string> {
    const response = await this.post("/api/upload-tokens", {});
    return response.data.upload_token;
  }

  // ============================================
  // Admin Methods
  // ============================================

  async getAdminStats(): Promise<AdminStats> {
    const response = await this.get("/api/admin/stats");
    return response.data;
  }

  /** Every transaction (with the same type filter as the list) as a CSV file that opens in Excel. */
  async exportAdminTransactions(type?: string, search?: string): Promise<{ blob: Blob; filename: string }> {
    const token = this.getToken();
    const params = new URLSearchParams();
    if (type) params.set("type", type);
    if (search) params.set("search", search);
    const q = params.size ? `?${params}` : "";
    const res = await fetch(`${API_URL}/api/admin/transactions/export${q}`, {
      headers: { Authorization: token ? `Bearer ${token}` : "", Accept: "text/csv" },
    });
    if (!res.ok) {
      const json = await res.json().catch(() => null);
      throw new Error(json?.message || "The export failed.");
    }
    const disposition = res.headers.get("content-disposition") ?? "";
    const filename = /filename="?([^";]+)"?/.exec(disposition)?.[1] ?? "kickair-transactions.csv";
    return { blob: await res.blob(), filename };
  }

  /** search: an order number (ORD-000040 or 40), a transaction number (TXN-000123) or a name / email. */
  async getAdminTransactions(page = 1, type?: string, status?: string, userId?: number, search?: string): Promise<AdminTransactionsResponse> {
    const params = new URLSearchParams({ page: String(page) });
    if (type) params.set("type", type);
    if (status) params.set("status", status);
    if (userId) params.set("user", String(userId));
    if (search) params.set("search", search);
    return this.get(`/api/admin/transactions?${params}`);
  }

  async getAdminWithdrawals(page = 1, status?: string): Promise<AdminTransactionsResponse> {
    const params = new URLSearchParams({ page: String(page) });
    if (status) params.set("status", status);
    return this.get(`/api/admin/withdrawals?${params}`);
  }

  /** `reference` is the bank transfer's reference: it is stored on the payout and sent to the freelancer. */
  async approveWithdrawal(transactionId: number, reference: string): Promise<void> {
    await this.post(`/api/admin/withdrawals/${transactionId}/approve`, { reference });
  }

  // ── Admin Orders (read-only) and the activity log ─────────────────────────

  async getAdminOrders(params: { page?: number; status?: string; search?: string; user?: number } = {}): Promise<{ data: AdminOrder[]; meta: PageMeta }> {
    const query = new URLSearchParams({ page: String(params.page ?? 1) });
    if (params.status) query.set("status", params.status);
    if (params.search) query.set("search", params.search);
    if (params.user) query.set("user", String(params.user));
    const response = await this.get(`/api/admin/orders?${query}`);
    return response.data;
  }

  async getAdminOrder(orderId: number): Promise<AdminOrderDetail> {
    const response = await this.get(`/api/admin/orders/${orderId}`);
    return response.data;
  }

  async getAdminActivity(page = 1, area?: string): Promise<{ data: AdminActivityEntry[]; meta: PageMeta }> {
    const query = new URLSearchParams({ page: String(page) });
    if (area) query.set("area", area);
    const response = await this.get(`/api/admin/activity?${query}`);
    return response.data;
  }

  async rejectWithdrawal(transactionId: number, note?: string): Promise<void> {
    await this.post(`/api/admin/withdrawals/${transactionId}/reject`, { note: note ?? "" });
  }

  // ── KYC (user-facing) ────────────────────────────────────────────────────

  async getKycStatus(): Promise<IdentityVerification | null> {
    const response = await this.get("/api/kyc/status");
    return response.data ?? null;
  }

  // Submit KYC: a document type, the front (and back, for ID cards/licenses) of the
  // document, and a live selfie. `back` is null for passports.
  async submitKyc(documentType: string, front: File, back: File | null, selfie: File): Promise<IdentityVerification> {
    const formData = new FormData();
    formData.append("document_type", documentType);
    formData.append("id_document", front);
    if (back) formData.append("document_back", back);
    formData.append("selfie", selfie);

    const url = `${API_URL}/api/kyc/submit`;
    const token = this.getToken();

    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: token ? `Bearer ${token}` : "",
        Accept: "application/json",
      },
      body: formData,
    });

    const json = await res.json();
    if (!res.ok) {
      throw new Error(json.message || "KYC submission failed.");
    }
    return json.data;
  }

  // ── KYC (admin) ──────────────────────────────────────────────────────────

  async getAdminKyc(page = 1, status?: string): Promise<{ data: AdminKycSubmission[]; meta: PageMeta }> {
    const params = new URLSearchParams({ page: String(page) });
    if (status) params.set("status", status);
    const response = await this.get(`/api/admin/kyc?${params}`);
    return response.data;
  }

  async approveKyc(kycId: number): Promise<AdminKycSubmission> {
    const response = await this.post(`/api/admin/kyc/${kycId}/approve`, {});
    return response.data;
  }

  async rejectKyc(kycId: number, adminNote: string): Promise<AdminKycSubmission> {
    const response = await this.post(`/api/admin/kyc/${kycId}/reject`, { admin_note: adminNote });
    return response.data;
  }

  // ── Admin Dashboard ──────────────────────────────────────────────────────

  async getAdminDashboardStats(): Promise<AdminDashboardStats> {
    const response = await this.get("/api/admin/dashboard/stats");
    return response.data;
  }

  // ── Admin Users ──────────────────────────────────────────────────────────

  // ============================================
  // Order Actions
  // ============================================

  async deliverOrder(orderId: number, deliveryNote?: string, deliveryAttachments?: { url: string; file_name: string; file_type: string }[]): Promise<Order> {
    const response = await this.post(`/api/orders/${orderId}/deliver`, { delivery_note: deliveryNote ?? null, delivery_attachments: deliveryAttachments ?? [] });
    return response.data;
  }

  async approveOrder(orderId: number): Promise<Order> {
    const response = await this.post(`/api/orders/${orderId}/approve`, {});
    return response.data;
  }

  async cancelOrder(orderId: number): Promise<Order> {
    const response = await this.post(`/api/orders/${orderId}/cancel`, {});
    return response.data;
  }

  async downloadOrderAttachment(orderId: number, fileUrl: string): Promise<Blob> {
    const token = this.getToken();
    const res = await fetch(`${API_URL}/api/orders/${orderId}/attachments/download?url=${encodeURIComponent(fileUrl)}`, {
      headers: {
        Authorization: token ? `Bearer ${token}` : "",
        Accept: "application/json",
      },
    });
    if (!res.ok) {
      const json = await res.json().catch(() => null);
      throw new Error(json?.message || "Download failed.");
    }
    return res.blob();
  }

  // Deadlines: the freelancer asks for more time, the client answers; a Late order gets a new deadline.
  async requestOrderExtension(orderId: number, until: string, reason: string): Promise<Order> {
    const response = await this.post(`/api/orders/${orderId}/extension`, { until, reason });
    return response.data;
  }

  async acceptOrderExtension(orderId: number): Promise<Order> {
    const response = await this.post(`/api/orders/${orderId}/extension/accept`, {});
    return response.data;
  }

  async declineOrderExtension(orderId: number): Promise<Order> {
    const response = await this.post(`/api/orders/${orderId}/extension/decline`, {});
    return response.data;
  }

  async setOrderDeadline(orderId: number, dueDate: string): Promise<Order> {
    const response = await this.post(`/api/orders/${orderId}/deadline`, { due_date: dueDate });
    return response.data;
  }

  async requestRevision(orderId: number, revisionNote: string): Promise<Order> {
    const response = await this.post(`/api/orders/${orderId}/request-revision`, { revision_note: revisionNote });
    return response.data;
  }

  async resubmitOrder(orderId: number, deliveryNote?: string, deliveryAttachments?: { url: string; file_name: string; file_type: string }[]): Promise<Order> {
    const response = await this.post(`/api/orders/${orderId}/resubmit`, { delivery_note: deliveryNote ?? null, delivery_attachments: deliveryAttachments ?? [] });
    return response.data;
  }

  async openDispute(orderId: number, reason: string, evidenceFiles?: { url: string; file_name: string; file_type: string }[]): Promise<{ dispute: AdminDispute; order_status: string }> {
    const response = await this.post(`/api/orders/${orderId}/dispute`, { reason, evidence_files: evidenceFiles ?? null });
    return response.data;
  }

  async submitDisputeEvidence(orderId: number, evidenceFiles: { url: string; file_name: string; file_type: string }[], statement?: string): Promise<void> {
    await this.put(`/api/orders/${orderId}/dispute/evidence`, { evidence_files: evidenceFiles, statement });
  }

  // ── Admin Disputes ────────────────────────────────────────────────────────

  async getAdminDisputes(page = 1, status?: string): Promise<{ data: AdminDispute[]; meta: PageMeta }> {
    const params = new URLSearchParams({ page: String(page) });
    if (status) params.set("status", status);
    const response = await this.get(`/api/admin/disputes?${params}`);
    return response.data;
  }

  async getAdminDispute(disputeId: number): Promise<AdminDispute> {
    const response = await this.get(`/api/admin/disputes/${disputeId}`);
    return response.data;
  }

  async resolveDispute(disputeId: number, data: { outcome: string; partial_freelancer_amount?: number; admin_note: string }): Promise<AdminDispute> {
    const response = await this.post(`/api/admin/disputes/${disputeId}/resolve`, data);
    return response.data;
  }

  // Start (or reuse) a direct, order-less conversation with a freelancer — used by
  // the "Message" button on a public freelancer profile. Returns the conversation.
  async startConversation(freelancerUserId: number): Promise<import("@/types/message").Conversation> {
    const res = await this.post("/api/conversations", { freelancer_user_id: freelancerUserId });
    return res.data;
  }

  // ── Conversation messages (used by dashboards + admin dispute chat) ─────────
  async getConversationMessages(conversationId: number): Promise<{ data: import("@/types/message").Message[] }> {
    return this.get(`/api/conversations/${conversationId}/messages`);
  }

  async sendConversationMessage(conversationId: number, body: string): Promise<{ data: import("@/types/message").Message }> {
    return this.post(`/api/conversations/${conversationId}/messages`, { body });
  }

  // A message with a file (image, PDF, Word document or zip, up to 10 MB), with optional text.
  async sendConversationFile(conversationId: number, file: File, body?: string): Promise<{ data: import("@/types/message").Message }> {
    const form = new FormData();
    form.append("file", file);
    if (body?.trim()) form.append("body", body.trim());
    return this.postMultipart(`/api/conversations/${conversationId}/messages`, form);
  }

  async getUnreadMessageCount(): Promise<number> {
    const response = await this.get("/api/messages/unread-count");
    return response.data.count;
  }

  // ── Notifications ─────────────────────────────────────────────────────────

  async getNotifications(page: number = 1): Promise<PaginatedNotificationsResponse> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const paginator: any = (await this.get(`/api/notifications?page=${page}`)).data;
    return {
      data: paginator.data ?? [],
      meta: paginator.current_page != null
        ? { current_page: paginator.current_page, last_page: paginator.last_page, per_page: paginator.per_page, total: paginator.total }
        : null,
    };
  }

  async getUnreadCount(): Promise<number> {
    const response = await this.get("/api/notifications/unread-count");
    return response.data.count;
  }

  async markNotificationRead(id: string): Promise<void> {
    await this.patch(`/api/notifications/${id}/read`, {});
  }

  async markAllNotificationsRead(): Promise<void> {
    await this.post("/api/notifications/read-all", {});
  }

  // ── Browser push subscriptions ────────────────────────────────────────────

  async storePushSubscription(subscription: {
    endpoint: string;
    keys: { p256dh: string; auth: string };
  }): Promise<void> {
    await this.post("/api/push-subscriptions", subscription);
  }

  async deletePushSubscription(endpoint: string): Promise<void> {
    await this.request("/api/push-subscriptions", {
      method: "DELETE",
      body: JSON.stringify({ endpoint }),
    });
  }

  // ── Admin: Service moderation ──────────────────────────────────────────────
  async getAdminServices(status?: string, page = 1): Promise<{ data: Service[]; meta: PageMeta }> {
    const params = new URLSearchParams({ page: String(page) });
    if (status) params.set("status", status);
    const res = await this.get(`/api/admin/services?${params}`);
    return res.data;
  }
  async approveService(id: number): Promise<void> { await this.post(`/api/admin/services/${id}/approve`, {}); }
  async rejectService(id: number, reason?: string): Promise<void> { await this.post(`/api/admin/services/${id}/reject`, { reason }); }
  async disableService(id: number, reason?: string): Promise<void> { await this.post(`/api/admin/services/${id}/disable`, { reason }); }
  async enableService(id: number): Promise<void> { await this.post(`/api/admin/services/${id}/enable`, {}); }

  // ── Admin: Job post moderation ─────────────────────────────────────────────
  async getAdminJobPosts(status?: string, page = 1): Promise<{ data: JobPost[]; meta: PageMeta }> {
    const params = new URLSearchParams({ page: String(page) });
    if (status) params.set("status", status);
    const res = await this.get(`/api/admin/job-posts?${params}`);
    return res.data;
  }
  async approveJobPost(id: number): Promise<void> { await this.post(`/api/admin/job-posts/${id}/approve`, {}); }
  async rejectJobPost(id: number, reason?: string): Promise<void> { await this.post(`/api/admin/job-posts/${id}/reject`, { reason }); }

  // ── Order timeline ─────────────────────────────────────────────────────────
  async getOrderTimeline(orderId: number): Promise<{ data: OrderTimelineEvent[] }> {
    return this.get(`/api/orders/${orderId}/timeline`);
  }

  // Timeline events for every order between a conversation's two participants,
  // so the chat can interleave order history with messages.
  async getConversationOrderEvents(conversationId: number): Promise<{ data: import("@/types/message").ConversationOrderEvent[] }> {
    return this.get(`/api/conversations/${conversationId}/order-events`);
  }

  /** The person, orders, custom-order negotiations and files around one chat. */
  async getConversationContext(conversationId: number): Promise<import("@/types/message").ConversationContext> {
    const res = await this.get(`/api/conversations/${conversationId}/context`);
    return res.data;
  }

  async getAdminUsers(params: {
    page?: number;
    search?: string;
    role?: string;
    kyc?: string;
    status?: string;
    sort?: string;
    dir?: "asc" | "desc";
  } = {}): Promise<{ data: AdminUser[]; meta: PageMeta }> {
    const query = new URLSearchParams();
    if (params.page) query.set("page", String(params.page));
    if (params.search) query.set("search", params.search);
    if (params.role) query.set("role", params.role);
    if (params.kyc) query.set("kyc", params.kyc);
    if (params.status) query.set("status", params.status);
    if (params.sort) query.set("sort", params.sort);
    if (params.dir) query.set("dir", params.dir);
    const res = await this.get(`/api/admin/users?${query}`);
    return res.data;
  }

  // Full detail for one user (admin User Detail page).
  async getAdminUser(id: number): Promise<AdminUserDetail> {
    const res = await this.get(`/api/admin/users/${id}`);
    return res.data;
  }

  // ── Admin user moderation ──────────────────────────────────────────────────
  /** days: 1, 3, 7 or 30 from the lock-out, or null for "until lifted". blockNow skips finishing open orders (13.3). */
  async suspendAdminUser(id: number, reason: string, days: number | null = null, blockNow = false): Promise<AdminAccountStatus> {
    const res = await this.post(`/api/admin/users/${id}/suspend`, { reason, days, block_now: blockNow });
    return res.data;
  }
  async unsuspendAdminUser(id: number): Promise<AdminAccountStatus> {
    const res = await this.post(`/api/admin/users/${id}/unsuspend`, {});
    return res.data;
  }
  async banAdminUser(id: number, reason: string, blockNow = false): Promise<AdminAccountStatus> {
    const res = await this.post(`/api/admin/users/${id}/ban`, { reason, block_now: blockNow });
    return res.data;
  }
  /** "Block now": lock out someone who is still finishing their open orders. */
  async lockAdminUser(id: number): Promise<AdminAccountStatus> {
    const res = await this.post(`/api/admin/users/${id}/lock`, {});
    return res.data;
  }
  async unbanAdminUser(id: number): Promise<AdminAccountStatus> {
    const res = await this.post(`/api/admin/users/${id}/unban`, {});
    return res.data;
  }
  async sendAdminUserEmail(id: number, subject: string, message: string): Promise<void> {
    await this.post(`/api/admin/users/${id}/send-email`, { subject, message });
  }

  // ── Admin Categories ──────────────────────────────────────────────────────
  async getAdminCategories(): Promise<AdminCategory[]> {
    const res = await this.get("/api/admin/categories");
    return res.data;
  }

  /** Owner labels waiting to be sorted, grouped by group + label with how many listings carry each. */
  async getUnsortedCategories(): Promise<UnsortedCategoryRow[]> {
    const res = await this.get("/api/admin/categories/unsorted");
    return res.data;
  }

  /** Turn an owner label into a subcategory (under `parent_id`, default the row's group) and move every listing carrying it. */
  async promoteUnsorted(body: { group_id: number; label: string; parent_id?: number | null; name?: string }): Promise<UnsortedMove> {
    const res = await this.post("/api/admin/categories/unsorted/promote", body);
    return res.data;
  }

  /** Move every listing carrying an owner label into an existing subcategory. */
  async fileUnsorted(body: { group_id: number; label: string; category_id: number }): Promise<UnsortedMove> {
    const res = await this.post("/api/admin/categories/unsorted/file", body);
    return res.data;
  }

  async createAdminCategory(name: string, parentId?: number | null): Promise<AdminCategory> {
    const res = await this.post("/api/admin/categories", {
      category_name: name,
      ...(parentId ? { parent_id: parentId } : {}),
    });
    return res.data;
  }

  // Assign/replace a service's category (admin) — used for reviewing requested categories
  // and re-filing live listings. Clears any pending request and notifies the owner.
  async setServiceCategory(serviceId: number, categoryId: number, reason?: string): Promise<void> {
    await this.post(`/api/admin/services/${serviceId}/category`, { category_id: categoryId, ...(reason ? { reason } : {}) });
  }

  async setJobPostCategory(jobPostId: number, categoryId: number, reason?: string): Promise<void> {
    await this.post(`/api/admin/job-posts/${jobPostId}/category`, { category_id: categoryId, ...(reason ? { reason } : {}) });
  }

  async updateAdminCategory(id: number, data: Partial<{ category_name: string; is_active: boolean }>): Promise<AdminCategory> {
    const res = await this.put(`/api/admin/categories/${id}`, data);
    return res.data;
  }

  /** Delete a category; one that still holds listings needs `moveTo`, a subcategory they move to first. */
  async deleteAdminCategory(id: number, moveTo?: number): Promise<{ moved: { services: number; job_posts: number }; moved_to: AdminCategory | null }> {
    const res = await this.delete(`/api/admin/categories/${id}${moveTo ? `?move_to=${moveTo}` : ""}`);
    return res.data;
  }

  // ── Admin Skills ──────────────────────────────────────────────────────────
  async getAdminSkills(): Promise<AdminSkill[]> {
    const res = await this.get("/api/admin/skills");
    return res.data;
  }

  async createAdminSkill(name: string): Promise<AdminSkill> {
    const res = await this.post("/api/admin/skills", { expertise_name: name });
    return res.data;
  }

  async deleteAdminSkill(id: number): Promise<void> {
    await this.delete(`/api/admin/skills/${id}`);
  }

  // ── Custom orders (negotiated, milestone-paid work) ────────────────────────
  async getMyCustomOrders(): Promise<CustomOrder[]> {
    const res = await this.get("/api/custom-orders/mine");
    return res.data;
  }

  async getIncomingCustomOrders(): Promise<CustomOrder[]> {
    const res = await this.get("/api/custom-orders/incoming");
    return res.data;
  }

  async getCustomOrder(id: number | string): Promise<CustomOrder> {
    const res = await this.get(`/api/custom-orders/${id}`);
    return res.data;
  }

  async requestCustomOrder(serviceId: number, payload: CreateCustomOrderRequest): Promise<CustomOrder> {
    const res = await this.post(`/api/services/${serviceId}/custom-orders`, payload);
    return res.data;
  }

  async sendCustomOffer(id: number, payload: SendCustomOfferRequest): Promise<CustomOrder> {
    const res = await this.post(`/api/custom-orders/${id}/offer`, payload);
    return res.data;
  }

  // Freelancer proposes a custom order directly to a client (lands as an offer
  // the client must still accept — the freelancer can never self-approve).
  async createDirectCustomOffer(payload: CreateDirectCustomOfferRequest): Promise<CustomOrder> {
    const res = await this.post("/api/custom-orders/direct", payload);
    return res.data;
  }

  async acceptCustomOrder(id: number, clientNote?: string | null): Promise<CustomOrder> {
    const res = await this.post(`/api/custom-orders/${id}/accept`, clientNote ? { client_note: clientNote } : {});
    return res.data;
  }

  /** Client answers the offer on the table with terms of their own. */
  async counterCustomOffer(id: number, payload: CounterCustomOfferRequest): Promise<CustomOrder> {
    const res = await this.post(`/api/custom-orders/${id}/counter`, payload);
    return res.data;
  }

  /** Freelancer agrees to the client's counter-offer as it stands; the client then pays it. */
  async acceptCustomCounter(id: number): Promise<CustomOrder> {
    const res = await this.post(`/api/custom-orders/${id}/accept-counter`, {});
    return res.data;
  }

  async declineCustomOrder(id: number): Promise<CustomOrder> {
    const res = await this.post(`/api/custom-orders/${id}/decline`, {});
    return res.data;
  }

  async withdrawCustomOrder(id: number): Promise<CustomOrder> {
    const res = await this.post(`/api/custom-orders/${id}/withdraw`, {});
    return res.data;
  }

  async endCustomOrder(id: number): Promise<CustomOrder> {
    const res = await this.post(`/api/custom-orders/${id}/end`, {});
    return res.data;
  }

  async fundMilestone(milestoneId: number): Promise<CustomOrder> {
    const res = await this.post(`/api/custom-order-milestones/${milestoneId}/fund`, {});
    return res.data;
  }

  async submitMilestone(milestoneId: number, payload: { submission_note?: string; deliverables?: { url: string; file_name: string; file_type?: string | null }[] } = {}): Promise<CustomOrder> {
    const res = await this.post(`/api/custom-order-milestones/${milestoneId}/submit`, payload);
    return res.data;
  }

  async approveMilestone(milestoneId: number): Promise<CustomOrder> {
    const res = await this.post(`/api/custom-order-milestones/${milestoneId}/approve`, {});
    return res.data;
  }

  async requestMilestoneRevision(milestoneId: number, revisionNote: string): Promise<CustomOrder> {
    const res = await this.post(`/api/custom-order-milestones/${milestoneId}/request-revision`, { revision_note: revisionNote });
    return res.data;
  }
}

/** Laravel paginator meta, as every paginated admin list returns it. */
export interface PageMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface AdminDashboardStats {
  users: {
    total: number;
    new_today: number;
    new_freelancers_today: number;
    new_clients_today: number;
  };
  orders: {
    active: number;
    completed_today: number;
    total_completed: number;
  };
  gmv: {
    today: string;
    total: string;
  };
  /** What the platform kept in fees on money released to freelancers. */
  income: {
    today: string;
    total: string;
  };
  withdrawals: {
    pending_count: number;
    pending_amount: string;
    oldest_at: string | null;
  };
  kyc: {
    pending_count: number;
    oldest_at: string | null;
  };
  disputes: {
    open_count: number;
    oldest_at: string | null;
  };
  listings: {
    pending_services: number;
    pending_jobs: number;
    oldest_at: string | null;
  };
}

export interface AdminUser {
  id: number;
  name: string;
  email: string | null;
  telephone: string | null;
  avatar_url: string | null;
  is_client: boolean;
  is_freelancer: boolean;
  is_admin: boolean;
  is_verified_id: boolean;
  email_verified_at: string | null;
  kyc_status: string | null;
  suspended_at: string | null;
  banned_at: string | null;
  /** Set while the user has switched their own account off in Settings. */
  deactivated_at?: string | null;
  freelancer_rating: string | null;
  completed_orders: number | null;
  created_at: string;
}

export interface AdminUserKycDocument {
  label: string;
  url: string;
  kind: "doc" | "selfie";
}

export interface AdminUserKyc {
  id: number;
  status: "pending" | "approved" | "rejected";
  document_type: string | null;
  submitted_at: string;
  reviewed_at: string | null;
  reviewer: string | null;
  admin_note: string | null;
  documents: AdminUserKycDocument[];
}

export interface AdminAccountStatus {
  suspended_at: string | null;
  suspension_reason: string | null;
  banned_at: string | null;
  ban_reason: string | null;
  /** Set while the user has switched their own account off in Settings. */
  deactivated_at?: string | null;
  /** What the user picked or typed when deactivating. */
  deactivation_reason?: string | null;
  /** The suspension or ban as it stands (13.3); null when neither. */
  restriction?: {
    kind: "suspended" | "banned";
    reason: string | null;
    stage: "finishing" | "locked";
    days: number | null;
    ends_at: string | null;
  } | null;
  /** Orders the person still has to finish, shown in the Suspend and Ban windows. */
  open_orders?: { id: number; title: string | null; status: string; role: "client" | "freelancer" }[];
}

export interface AdminUserDetail {
  id: number;
  name: string;
  email: string | null;
  telephone: string | null;
  avatar_url: string | null;
  is_client: boolean;
  is_freelancer: boolean;
  is_verified_id: boolean;
  is_verified_phone: boolean;
  email_verified_at: string | null;
  created_at: string;
  last_active_at: string | null;
  location: string | null;
  account_status: AdminAccountStatus;
  freelancer_profile: {
    tagline: string | null;
    about: string | null;
    location: string | null;
    level: string;
    rating: number | null;
    rating_count: number;
    completed_orders: number;
    skills: string[];
    languages: { name: string; proficiency: string }[];
  } | null;
  client_profile: {
    company_name: string | null;
    industry: string | null;
    location: string | null;
    website: string | null;
    about: string | null;
  } | null;
  activity: {
    orders_placed?: number;
    orders_completed_as_client?: number;
    job_posts?: number;
    total_spent?: number;
    orders_completed?: number;
    services?: number;
    rating?: number | null;
    reviews?: number;
    total_earned?: number;
  };
  /** What they hold now: the wallet balance plus the two escrow figures. */
  wallet: {
    available_balance: number;
    committed_to_orders: number;
    pending_earnings: number;
  };
  kyc: AdminUserKyc | null;
}

export interface AdminStats {
  gmv_today: string;
  total_gmv: string;
  pending_payouts_amount: string;
  pending_payouts_count: number;
  refunds_today_amount: string;
  refunds_today_count: number;
  income_today: string;
  total_income: string;
}

export interface AdminOrderParty {
  id: number | null;
  name: string;
  email: string | null;
  avatar_url: string | null;
}

/** Where an order's money is: `held` in escrow, `released`, `refunded`, `split` by a dispute, or paid per `milestones` (legacy custom orders). */
export interface AdminOrderMoney {
  state: "held" | "released" | "refunded" | "split" | "milestones";
  price: number;
  held: number;
  freelancer_receives: number;
  platform_fee: number;
  client_refund: number;
}

export interface AdminOrder {
  id: number;
  reference: string;
  status: OrderStatus;
  type: "service" | "job" | "custom";
  title: string;
  price: string | null;
  created_at: string;
  updated_at: string;
  delivered_at: string | null;
  auto_approve_at: string | null;
  money: AdminOrderMoney;
  client: AdminOrderParty;
  freelancer: AdminOrderParty;
  /** The order's latest dispute, if it ever had one. */
  dispute: { id: number; sequence: number; status: "open" | "resolved"; outcome: DisputeOutcome | null } | null;
}

export interface AdminOrderDetail extends AdminOrder {
  conversation_id: number | null;
  /** The buyer's optional checkout note. */
  client_note?: string | null;
  package: string | null;
  delivery_history: NonNullable<AdminDispute["order"]["delivery_history"]>;
  revision_history: NonNullable<AdminDispute["order"]["revision_history"]>;
  custom_order: AdminDispute["order"]["custom_order"] | null;
  job_origin?: AdminDispute["order"]["job_origin"];
  disputes: { id: number; sequence: number; status: "open" | "resolved"; outcome: DisputeOutcome | null; opened_at: string; resolved_at: string | null }[];
  transactions: AdminTransaction[];
}

/** One row of the console's activity log: what an admin did, and to what. */
export interface AdminActivityEntry {
  id: number;
  action: string;
  area: string;
  subject_type: "user" | "dispute" | "order" | null;
  subject_id: number | null;
  summary: string;
  admin: { id: number | null; name: string };
  created_at: string;
}

export interface AdminTransaction {
  id: number;
  /** TXN-000123: the row's own number. */
  reference?: string;
  wallet_id: number;
  order_id: number | null;
  /** ORD-000040 when the row belongs to an order. */
  order_reference?: string | null;
  /** The row this one follows up ("for TXN-000122"), on rows written since 7.3. */
  follows_reference?: string | null;
  type: string;
  amount: string;
  balance_after: string;
  status: "pending" | "completed" | "cancelled";
  description: string;
  admin_note: string | null;
  metadata: Record<string, string | undefined>;
  created_at: string;
  updated_at: string;
  user?: {
    id: number;
    name: string;
    email: string;
  };
}

export interface AdminTransactionsResponse {
  status: string;
  message: string;
  data: {
    data: AdminTransaction[];
    meta: {
      current_page: number;
      last_page: number;
      per_page: number;
      total: number;
    };
  };
}

export interface AdminCategory {
  id: number;
  parent_id: number | null;
  category_name: string;
  is_active: boolean;
  /** The "Something else" group where listings that fit no group land. Can't be deleted or given subcategories. */
  is_catch_all: boolean;
  /** Live + pending services filed under this category (admin list only). */
  services_count?: number;
  job_posts_count?: number;
  created_at: string;
  updated_at: string;
}

/** One owner label on one group, with how many listings carry it. */
export interface UnsortedCategoryRow {
  group_id: number;
  label: string;
  services_count: number;
  job_posts_count: number;
  last_seen_at: string | null;
  group: { id: number; category_name: string; is_catch_all: boolean } | null;
}

export interface UnsortedMove {
  category: AdminCategory;
  moved: { services: number; job_posts: number };
}

export interface AdminSkill {
  id: number;
  expertise_name: string;
  /** Freelancers who picked this skill (admin list only). */
  freelancer_profiles_count?: number;
  created_at: string;
  updated_at: string;
}

export const api = new ApiClient();
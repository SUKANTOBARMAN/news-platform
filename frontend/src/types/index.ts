/**
 * Backend Pydantic schema-র সাথে মিলিয়ে TypeScript ইন্টারফেস।
 * নতুন মডিউল যোগ হলে এখানে ও backend/app/schemas/-এ একসাথে আপডেট করবে।
 */
export interface Role {
  id: number;
  name: string;
}

export interface User {
  id: number;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  is_journalist: boolean;
  preferred_locale: string;
  is_active?: boolean;
  email_verified_at?: string | null;
  last_login_at?: string | null;
  created_at: string;
  roles: Role[];
}

export interface UserCreatePayload {
  first_name: string;
  last_name: string;
  email?: string;
  phone?: string;
  password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
}

export interface SessionInfo {
  family_id: string;
  device_label: string | null;
  ip_address: string | null;
  created_at: string;
  last_used_at: string | null;
  is_current: boolean;
}

export interface AuditLogEntry {
  id: number;
  actor_id: number | null;
  actor_name: string | null;
  action: string;
  entity_type: string;
  entity_id: number | null;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  ip_address?: string | null;
  created_at: string;
}

export interface AuditLogPage {
  items: AuditLogEntry[];
  total: number;
  skip: number;
  limit: number;
}

export interface TrashItem {
  kind: string;
  kind_label: string;
  id: number;
  title: string;
  deleted_at: string;
  deleted_by_name: string | null;
  days_left: number;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  parent_id: number | null;
  materialized_path: string;
  locale: string;
  description: string | null;
  color_hex: string | null;
  icon_name: string | null;
  is_menu_item: boolean;
  is_sensitive: boolean;
  sort_order: number;
  show_on_homepage: boolean;
}

export interface ArticleAuthor {
  id: number;
  user_id: number;
  contribution_type: string;
  is_primary: boolean;
  byline_override: string | null;
}

export interface ArticleBlock {
  id: number;
  block_type: string;
  content: Record<string, unknown>;
  sort_order: number;
  is_visible: boolean;
}

export interface ArticleListItem {
  headline_test?: { id: number; variants: { key: string; text: string }[] } | null;
  scheduled_at?: string | null;
  id: number;
  headline: string;
  sub_headline: string | null;
  slug: string;
  kicker: string | null;
  excerpt: string | null;
  location: string | null;
  custom_byline: string | null;
  status: string;
  primary_category_id: number;
  is_breaking: boolean;
  view_count: number;
  published_at: string | null;
  featured_image_url: string | null;
  featured_image_alt: string | null;
  institution_name: string | null;
  institution_slug: string | null;
  desk_id?: number | null;
  desk_name?: string | null;
  holder_id?: number | null;
  holder_name?: string | null;
  holder_role?: string | null;
  holder_since?: string | null;
  overdue?: boolean;
  returned_note?: string | null;
  trail?: { key: string; label: string; state: "done" | "current" | "todo" }[];
}

export interface Article extends ArticleListItem {
  comment_count: number;
  created_by: number;
  created_at: string;
  blocks: ArticleBlock[];
  authors: ArticleAuthor[];
  rich_content: Record<string, unknown> | null;
  rich_content_version?: number;
  word_count?: number;
  reading_time_minutes?: number;
  featured_image_url: string | null;
  featured_image_alt: string | null;
  featured_image_caption: string | null;
  featured_image_credit?: string | null;
  featured_image_id?: number | null;
  featured_image_variants?: Record<string, string> | null;
  featured_image_width?: number | null;
  featured_image_height?: number | null;
  assigned_editor_id: number | null;
  homepage_position: string | null;
  featured_image_focal_x: number | null;
  featured_image_focal_y: number | null;
  institution_id: number | null;
  is_locked?: boolean;
  locked_reason?: string | null;
  remaining_free?: number | null;

    
}

export interface Comment {
  id: number;
  article_id: number;
  user_id: number;
  parent_id: number | null;
  body: string;
  status: string;
  up_votes: number;
  down_votes: number;
  created_at: string;
}



export interface Plan {
  id: number;
  name: string;
  slug: string;
  price: number;
  currency: string;
  billing_cycle: string;
  trial_days: number;
  features: string[];
  free_articles_per_month: number | null;
}

export interface Subscription {
  id: number;
  plan_id: number;
  status: string;
  starts_at: string;
  ends_at: string;
  cancelled_at: string | null;
  plan: Plan;
}

export interface Transaction {
  id: number;
  amount: number;
  currency: string;
  transaction_ref: string;
  payment_gateway: string;
  status: string;
  created_at: string;
}

export interface BookmarkArticle {
  id: number;
  headline: string;
  slug: string;
  kicker: string | null;
  primary_category_id: number;
  featured_image_url: string | null;
}

export interface Bookmark {
  id: number;
  article_id: number;
  folder_name: string;
  note: string | null;
  created_at: string;
  article: BookmarkArticle | null;
}

export type ReactionType = "like" | "love" | "insightful" | "angry" | "sad" | "wow";

export const REACTION_EMOJIS: Record<ReactionType, string> = {
  like: "👍",
  love: "❤️",
  insightful: "💡",
  angry: "😠",
  sad: "😢",
  wow: "😮",
};

export interface Tag {
  id: number;
  name: string;
  slug: string;
  locale: string;
  article_count: number;
}

export interface ArticleCreatePayload {
  headline: string;
  sub_headline?: string;
  slug: string;
  kicker?: string;
  excerpt?: string;
  location?: string;
  custom_byline?: string;
  primary_category_id: number;
  is_paywalled?: boolean;
  is_breaking?: boolean;
}

export interface ArticleBlockCreatePayload {
  block_type: string;
  content: Record<string, unknown>;
  sort_order: number;
}

export interface RelatedArticle {
  id: number;
  related_article_id: number;
  sort_order: number;
}

export interface Notification {
  id: number;
  type: string;
  title: string;
  body: string | null;
  action_url: string | null;
  read_at: string | null;
  created_at: string;
}

export interface Topic {
  id: number;
  name: string;
  slug: string;
  is_trending?: boolean;
}


export interface TicketReply {
  id: number;
  user_id: number;
  message: string;
  is_internal_note: boolean;
  created_at: string;
}

export interface SupportTicket {
  id: number;
  ticket_number: string;
  subject: string;
  issue_type: string;
  priority: string;
  status: string;
  assigned_to: number | null;
  replies: TicketReply[];
}

export interface TicketTier {
  id: number;
  tier_name: string;
  price: number;
  quantity_available: number;
  quantity_sold: number;
}

export interface Event {
  id: number;
  title: string;
  slug: string;
  organizer_id: number;
  start_time: string;
  end_time: string;
  venue_name: string | null;
  is_virtual: boolean;
  is_active: boolean;
  cover_image_url?: string | null;
  ticket_tiers: TicketTier[];
}

export interface EventAttendee {
  id: number;
  ticket_number: string;
  attendee_name: string;
  attendee_email: string;
  is_checked_in: boolean;
}

export interface MediaAsset {
  id: number;
  uploader_id: number;
  original_filename: string;
  file_path: string;
  mime_type: string;
  file_size: number;
  width: number | null;
  height: number | null;
  alt_text: string | null;
  caption: string | null;
  status: string;
  created_at: string;
  focal_x: number;
  focal_y: number;
}

export interface Desk {
  id: number;
  name: string;
  slug: string;
  parent_desk_id: number | null;
  desk_head_id: number | null;
  is_active: boolean;
}

export interface Pitch {
  id: number;
  pitched_by: number;
  desk_id: number;
  headline_draft: string;
  pitch_text: string;
  status: string;
  reviewed_by: number | null;
  feedback: string | null;
  resulted_in_article_id: number | null;
  created_at: string;
}

export interface Assignment {
  id: number;
  desk_id: number;
  assigned_to: number;
  assigned_by: number;
  story_brief: string;
  deadline: string;
  priority: string;
  status: string;
  pitch_id: number | null;
  article_id: number | null;
  completed_at: string | null;
}

export interface ClassifiedCategory {
  id: number;
  name: string;
  slug: string;
  parent_id: number | null;
}

export interface ClassifiedAd {
  id: number;
  user_id: number;
  category_id: number;
  title: string;
  description: string;
  price: number | null;
  location: string | null;
  status: string;
  views_count: number;
  cover_image_url?: string | null;
  created_at: string;
}


export interface Podcast {
  id: number;
  title: string;
  slug: string;
  description: string | null;
  host_id: number;
  is_active: boolean;
  cover_image_url?: string | null;
}

export interface PodcastEpisode {
  id: number;
  podcast_id: number;
  title: string;
  slug: string;
  description: string | null;
  audio_url?: string | null;
  episode_number: number | null;
  duration_seconds: number | null;
  published_at: string | null;
}

export interface LiveUpdate {
  id: number;
  content: { type: string; text: string };
  is_pinned: boolean;
  is_breaking: boolean;
  published_at: string;
}

export interface LiveEvent {
  id: number;
  title: string;
  slug: string;
  status: string;
  start_time: string;
  end_time: string | null;
  is_breaking: boolean;
  updates: LiveUpdate[];
}


export interface FactCheck {
  id: number;
  claim: string;
  claimant: string | null;
  rating: string;
  review_body: string;
  reviewer_id: number;
  published_at: string | null;
}

export interface Correction {
  id: number;
  article_id: number;
  editor_note: string | null;
  original_text: string | null;
  corrected_text: string | null;
  correction_type: string;
  is_significant: boolean;
  corrected_by: number;
  published_at: string;
}

export const RATING_LABELS: Record<string, string> = {
  true: "সত্য",
  mostly_true: "মূলত সত্য",
  half_true: "আংশিক সত্য",
  mostly_false: "মূলত মিথ্যা",
  false: "মিথ্যা",
  misleading: "বিভ্রান্তিকর",
  unverifiable: "যাচাই করা যায়নি",
};


export interface Setting {
  id: number;
  key: string;
  value: string | null;
  type: string;
  group: string;
  is_public: boolean;
}

export interface CmsPage {
  id: number;
  title: string;
  slug: string;
  content: { blocks: { type: string; text: string }[] };
  meta_title: string | null;
  meta_description: string | null;
  is_active: boolean;
}

export interface MenuItemNode {
  id: number;
  label: string;
  url: string | null;
  parent_id: number | null;
  sort_order: number;
}

export interface Menu {
  id: number;
  name: string;
  slug: string;
  locale: string;
  items: MenuItemNode[];
}


export interface PollOption {
  id: number;
  option_text: string;
  vote_count: number;
  sort_order: number;
}

export interface Poll {
  id: number;
  question: string;
  article_id: number | null;
  is_active: boolean;
  total_votes: number;
  options: PollOption[];
}


export interface AdZone {
  id: number;
  zone_name: string;
  slug: string;
  width: number | null;
  height: number | null;
  is_active: boolean;
}

export interface AdCampaign {
  id: number;
  title: string;
  client_name: string;
  ad_zone_id: number;
  target_url: string;
  start_date: string;
  end_date: string;
  total_budget: number | null;
  spent_amount: number;
  is_active: boolean;
}

export interface TopArticleRevenue {
  article_id: number;
  headline: string;
  conversions: number;
  total_revenue: number;
}

export interface ContentSnapshot {
  id: number;
  article_id: number;
  snapshot_date: string;
  total_views: number;
  unique_views: number;
  subscriptions_attributed: number;
  ad_revenue_earned: number;
}


export interface FreelancerContract {
  id: number;
  user_id: number;
  payment_type: string;
  rate_amount: number;
  currency: string;
  is_active: boolean;
}

export interface InvoiceItem {
  id: number;
  description: string;
  quantity: number;
  unit: string;
  rate: number;
  amount: number;
}

export interface FreelancerInvoice {
  id: number;
  invoice_number: string;
  period_start: string;
  period_end: string;
  total_amount: number;
  status: string;
  items: InvoiceItem[];
}


export interface FeatureFlag {
  id: number;
  name: string;
  description: string | null;
  is_enabled: boolean;
  rollout_percentage: number;
}

export interface Following {
  id: number;
  followable_id: number;
  followable_type: "User" | "Category" | "Topic";
  name?: string | null;
  slug?: string | null;

}

export interface Translation {
  id: number;
  translated_article_id: number;
  locale: string;
  is_ai_translated: boolean;
}

export interface Embargo {
  id: number;
  article_id: number;
  embargo_until: string;
  reason: string | null;
  lifted_at: string | null;
}


export interface PuzzleListItem {
  id: number;
  title: string;
  slug: string;
  type: string;
  difficulty_level: string;
  is_premium: boolean;
  estimated_minutes: number | null;
}

export interface PuzzleQuestion {
  question: string;
  options: string[];
}

export interface PuzzleDetail extends PuzzleListItem {
  questions: PuzzleQuestion[];
}

export interface PuzzleSession {
  id: number;
  puzzle_id: number;
  is_completed: boolean;
  score: number | null;
  completed_at: string | null;
}


export interface AudioArticle {
  id: number;
  article_id: number;
  audio_url: string | null;
  voice_model: string;
  duration_seconds: number | null;
  language: string;
  status: string;
}


export interface PaywallRule {
  id: number;
  title: string;
  condition_logic: Record<string, unknown>;
  free_articles_override: number | null;
  priority: number;
  is_active: boolean;
}

export interface Institution {
  id: number;
  organization_name: string;
  plan_id: number;
  seats_allowed: number;
  seats_used?: number;
  is_active: boolean;
  domains: { id: number; domain_name: string }[];
}

export interface SubscriptionEvent {
  id: number;
  event_type: string;
  event_data: Record<string, unknown>;
  occurred_at: string;
}

export interface DeletionRequest {
  id: number;
  status: string;
  reason: string | null;
  completed_at: string | null;
  created_at: string;
}

export interface DataExport {
  id: number;
  status: string;
  file_path: string | null;
  expires_at: string | null;
  created_at: string;
}

export interface SeoMetadata {
  id: number;
  seoable_id: number;
  seoable_type: string;
  meta_title: string | null;
  meta_description: string | null;
  canonical_url: string | null;
  google_news_standout: boolean;
}

export interface ActivityLogEntry {
  id: number;
  actor_id: number | null;
  action: string;
  entity_type: string;
  entity_id: number;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  created_at: string;
}

export interface Webhook {
  id: number;
  name: string;
  target_url: string;
  event_type: string;
  secret_key: string;
  is_active: boolean;
}

export interface WebhookLog {
  id: number;
  webhook_id: number;
  event_type: string;
  payload: Record<string, unknown>;
  response_status: number | null;
  is_success: boolean;
  error_message: string | null;
  created_at: string;
}

export interface SocialAccount {
  id: number;
  platform: string;
  account_handle: string;
  is_active: boolean;
}

export interface SocialPost {
  id: number;
  article_id: number;
  social_account_id: number;
  custom_text: string | null;
  status: string;
  external_post_id: string | null;
  posted_at: string | null;
  engagement_data: Record<string, number> | null;
}

export interface WireSource {
  id: number;
  name: string;
  source_type: string;
  api_endpoint: string | null;
  is_active: boolean;
}

export interface WireIngestion {
  id: number;
  wire_source_id: number;
  external_id: string;
  raw_content: { headline: string; body: string; byline?: string };
  status: string;
  mapped_article_id: number | null;
  created_at: string;
}

export interface SyndicationPartner {
  id: number;
  partner_name: string;
  api_key: string;
  content_delay_hours: number;
  revenue_share_percentage: number;
  is_active: boolean;
}

export interface SyndicatedArticle {
  id: number;
  article_id: number;
  partner_id: number;
  status: string;
  synced_at: string | null;
}


export interface TipAdmin {
  id: number;
  anonymous_tracking_code: string;
  message: string;
  category: string;
  status: string;
  assigned_to: number | null;
  created_at: string;
}

export interface OfflineDownloadItem {
  id: number;
  article_id: number | null;
  podcast_episode_id: number | null;
  expires_at: string | null;
  created_at: string;
}

export interface RevisionListItem {
  id: number;
  snapshot_headline: string;
  revision_reason: string | null;
  revision_type: string;
  editor_id: number;
  created_at: string;
}

export interface RevisionDetail extends RevisionListItem {
  diff_data: {
    rich_content: Record<string, unknown> | null;
    headline: string;
    sub_headline: string | null;
  };
}

export interface InstitutionType {
  id: number;
  name: string;
  slug: string;
  sort_order: number;
}

export interface Institution {
  id: number;
  name: string;
  slug: string;
  institution_type_id: number;
  district: string | null;
  is_active: boolean;
}
// ── নিউজরুম ওয়ার্কস্পেস (ধাপ ১) ──
export interface WorkspaceSummary {
  articles: Record<string, number>;
  total_articles: number;
  published_this_month: number;
  total_views: number;
  assignments: { active: number; overdue: number; completed: number };
  pitches: Record<string, number>;
  desk: null | {
    queue: Record<string, number>;
    assignments_overdue: number;
    pending_pitches: number;
    assigned_to_me: number;
  };
}

export interface PagedArticles {
  items: ArticleListItem[];
  total: number;
  skip: number;
  limit: number;
}

export interface StatusHistoryEntry {
  id: number;
  article_id: number;
  from_status: string | null;
  to_status: string;
  changed_by: number | null;
  changed_by_name: string | null;
  note: string | null;
  created_at: string;
}

export interface AssignmentListItem extends Assignment {
  is_overdue: boolean;
  assignee_name: string | null;
  desk_name: string | null;
  created_at: string | null;
}

export interface PagedAssignments {
  items: AssignmentListItem[];
  total: number;
  skip: number;
  limit: number;
}

import { apiClient } from "@/api/client";
import type { Institution, PaywallRule, Plan, Subscription, SubscriptionEvent, Transaction } from "@/types";

// ── Public ──

export async function listPlans(): Promise<Plan[]> {
  const { data } = await apiClient.get<Plan[]>("/public/billing/plans");
  return data;
}

// ── User ──

export async function subscribe(planId: number, sourceArticleId?: number): Promise<Subscription> {
  const { data } = await apiClient.post<Subscription>("/user/billing/subscribe", {
    plan_id: planId,
    source_article_id: sourceArticleId,
  });
  return data;
}

export async function getMySubscription(): Promise<Subscription> {
  const { data } = await apiClient.get<Subscription>("/user/billing/subscription");
  return data;
}

export async function cancelSubscription(): Promise<Subscription> {
  const { data } = await apiClient.post<Subscription>("/user/billing/subscription/cancel");
  return data;
}

export async function listMyTransactions(): Promise<Transaction[]> {
  const { data } = await apiClient.get<Transaction[]>("/user/billing/transactions");
  return data;
}

export async function listMySubscriptionEvents(): Promise<SubscriptionEvent[]> {
  const { data } = await apiClient.get<SubscriptionEvent[]>("/user/billing/subscription/events");
  return data;
}

export async function checkInstitutionalAccess(
  email: string,
): Promise<{ has_access: boolean; organization_name: string | null }> {
  const { data } = await apiClient.post("/user/billing/institutional-access", { email });
  return data;
}

// ── Admin ──

export interface PlanCreatePayload {
  name: string;
  slug: string;
  price: number;
  currency?: string;
  billing_cycle?: string;
  trial_days?: number;
  features?: string[];
  free_articles_per_month?: number | null;
}

export async function createPlan(payload: PlanCreatePayload): Promise<Plan> {
  const { data } = await apiClient.post<Plan>("/admin/billing/plans", payload);
  return data;
}

export async function listAllPlans(): Promise<Plan[]> {
  const { data } = await apiClient.get<Plan[]>("/admin/billing/plans");
  return data;
}

export async function deactivatePlan(id: number): Promise<Plan> {
  const { data } = await apiClient.patch<Plan>(`/admin/billing/plans/${id}/deactivate`);
  return data;
}

export interface PaywallRuleCreatePayload {
  title: string;
  condition_logic?: Record<string, unknown>;
  free_articles_override?: number;
  priority?: number;
}

export async function createPaywallRule(payload: PaywallRuleCreatePayload): Promise<PaywallRule> {
  const { data } = await apiClient.post<PaywallRule>("/admin/billing/paywall-rules", payload);
  return data;
}

export async function listPaywallRules(): Promise<PaywallRule[]> {
  const { data } = await apiClient.get<PaywallRule[]>("/admin/billing/paywall-rules");
  return data;
}

export async function togglePaywallRule(ruleId: number): Promise<PaywallRule> {
  const { data } = await apiClient.patch<PaywallRule>(`/admin/billing/paywall-rules/${ruleId}/toggle`);
  return data;
}

export async function createInstitution(
  organizationName: string,
  planId: number,
  seatsAllowed = 100,
): Promise<Institution> {
  const { data } = await apiClient.post<Institution>("/admin/billing/institutions", {
    organization_name: organizationName,
    plan_id: planId,
    seats_allowed: seatsAllowed,
  });
  return data;
}

export async function listInstitutions(): Promise<Institution[]> {
  const { data } = await apiClient.get<Institution[]>("/admin/billing/institutions");
  return data;
}

export async function addInstitutionDomain(
  institutionId: number,
  domainName: string,
): Promise<Institution> {
  const { data } = await apiClient.post<Institution>(
    `/admin/billing/institutions/${institutionId}/domains`,
    { domain_name: domainName },
  );
  return data;
}
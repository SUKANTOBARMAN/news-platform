import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  addInstitutionDomain,
  createInstitution,
  createPaywallRule,
  createPlan,
  deactivatePlan,
  listAllPlans,
  listInstitutions,
  listPaywallRules,
  togglePaywallRule,
  type PaywallRuleCreatePayload,
  type PlanCreatePayload,
} from "@/api/billing";

// ── Plans ──

export function usePlansAdmin() {
  return useQuery({ queryKey: ["admin", "plans"], queryFn: listAllPlans });
}

export function useCreatePlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: PlanCreatePayload) => createPlan(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "plans"] });
      queryClient.invalidateQueries({ queryKey: ["plans"] });
    },
  });
}

export function useDeactivatePlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => deactivatePlan(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "plans"] });
      queryClient.invalidateQueries({ queryKey: ["plans"] });
    },
  });
}

// ── Paywall Rules ──

export function usePaywallRules() {
  return useQuery({ queryKey: ["admin", "paywallRules"], queryFn: listPaywallRules });
}

export function useCreatePaywallRule() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: PaywallRuleCreatePayload) => createPaywallRule(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "paywallRules"] });
    },
  });
}

export function useTogglePaywallRule() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ruleId: number) => togglePaywallRule(ruleId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "paywallRules"] });
    },
  });
}

// ── Institutions ──

export function useInstitutions() {
  return useQuery({ queryKey: ["admin", "institutions"], queryFn: listInstitutions });
}

export function useCreateInstitution() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      organizationName,
      planId,
      seatsAllowed,
    }: {
      organizationName: string;
      planId: number;
      seatsAllowed?: number;
    }) => createInstitution(organizationName, planId, seatsAllowed),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "institutions"] });
    },
  });
}

export function useAddInstitutionDomain() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ institutionId, domainName }: { institutionId: number; domainName: string }) =>
      addInstitutionDomain(institutionId, domainName),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "institutions"] });
    },
  });
}
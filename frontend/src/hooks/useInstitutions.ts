import { useQuery } from "@tanstack/react-query";

import { getInstitution, listInstitutions, listInstitutionTypes } from "@/api/institutions";

export function useInstitutionTypes() {
  return useQuery({
    queryKey: ["institutionTypes"],
    queryFn: listInstitutionTypes,
  });
}

/**
 * typeId পরিবর্তন হলে React Query নিজে থেকেই নতুন query চালায় (queryKey-তে
 * typeId থাকায়) -- এটাই "AJAX দিয়ে দ্বিতীয় ড্রপডাউন রিলোড" এর React সমতুল্য,
 * ম্যানুয়াল fetch()/XMLHttpRequest লেখার দরকার নেই।
 */
export function useInstitutions(typeId?: number) {
  return useQuery({
    queryKey: ["institutions", typeId],
    queryFn: () => listInstitutions(typeId),
    enabled: typeId !== undefined && typeId > 0,
  });
}

export function useAllInstitutions() {
  return useQuery({
    queryKey: ["institutions", "all"],
    queryFn: () => listInstitutions(),
  });
}

export function useInstitution(slug: string) {
  return useQuery({
    queryKey: ["institution", slug],
    queryFn: () => getInstitution(slug),
    enabled: !!slug,
  });
}
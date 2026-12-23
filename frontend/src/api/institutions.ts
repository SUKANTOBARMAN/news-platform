import { apiClient } from "@/api/client";
import type { Institution, InstitutionType } from "@/types";

export async function listInstitutionTypes(): Promise<InstitutionType[]> {
  const { data } = await apiClient.get<InstitutionType[]>("/public/institution-types/");
  return data;
}

/** ei ekta call-e chained dropdown-er dvitiyo ধাপ কাজ করে -- type_id দিলে শুধু ওই টাইপের প্রতিষ্ঠান আসে */
export async function listInstitutions(typeId?: number): Promise<Institution[]> {
  const { data } = await apiClient.get<Institution[]>("/public/institutions/", {
    params: typeId ? { type_id: typeId } : undefined,
  });
  return data;
}

export async function getInstitution(slug: string): Promise<Institution> {
  const { data } = await apiClient.get<Institution>(`/public/institutions/${slug}`);
  return data;
}

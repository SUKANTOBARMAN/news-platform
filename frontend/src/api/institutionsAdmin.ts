import { apiClient } from "@/api/client";
import type { Institution, InstitutionType } from "@/types";

export async function listTypesAdmin(): Promise<InstitutionType[]> {
  const { data } = await apiClient.get<InstitutionType[]>("/admin/institutions/types");
  return data;
}

export async function createType(payload: { name: string; slug: string; sort_order: number }) {
  const { data } = await apiClient.post<InstitutionType>("/admin/institutions/types", payload);
  return data;
}

export async function listInstitutionsAdmin(): Promise<Institution[]> {
  const { data } = await apiClient.get<Institution[]>("/admin/institutions/");
  return data;
}

export async function createInstitution(payload: {
  name: string;
  slug: string;
  institution_type_id: number;
  district?: string;
}) {
  const { data } = await apiClient.post<Institution>("/admin/institutions/", payload);
  return data;
}

export async function updateInstitution(id: number, payload: Partial<Institution>) {
  const { data } = await apiClient.patch<Institution>(`/admin/institutions/${id}`, payload);
  return data;
}

export async function deleteInstitution(id: number): Promise<void> {
  await apiClient.delete(`/admin/institutions/${id}`);
}

export async function updateType(
  id: number,
  payload: Partial<InstitutionType>,
): Promise<InstitutionType> {
  const { data } = await apiClient.patch<InstitutionType>(`/admin/institutions/types/${id}`, payload);
  return data;
}

export async function deleteType(id: number): Promise<void> {
  await apiClient.delete(`/admin/institutions/types/${id}`);
}

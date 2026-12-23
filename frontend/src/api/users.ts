import { apiClient } from "@/api/client";
import type { User, UserCreatePayload, Role } from "@/types";

/**
 * Module 2 (Identity & Access Management)-এর সাথে সম্পর্কিত API কল।
 * module-by-module implementation-এর সময় প্রতিটা মডিউলের জন্য এরকম একটা ফাইল
 * বানাবে (articles.ts, categories.ts, ...) -- react-query hook গুলো এখান
 * থেকেই ফাংশন import করবে।
 */
export async function createUser(payload: UserCreatePayload): Promise<User> {
  const { data } = await apiClient.post<User>("/users/", payload);
  return data;
}

export async function getUser(id: number): Promise<User> {
  const { data } = await apiClient.get<User>(`/users/${id}`);
  return data;
}

// ── Admin: Users ──

export async function listAllUsers(skip = 0, limit = 50): Promise<User[]> {
  const { data } = await apiClient.get<User[]>("/admin/users/", { params: { skip, limit } });
  return data;
}

export async function getUserById(userId: number): Promise<User> {
  const { data } = await apiClient.get<User>(`/admin/users/${userId}`);
  return data;
}

export async function assignRole(userId: number, roleId: number): Promise<User> {
  const { data } = await apiClient.post<User>(`/admin/users/${userId}/roles`, { role_id: roleId });
  return data;
}

export async function removeRole(userId: number, roleId: number): Promise<User> {
  const { data } = await apiClient.delete<User>(`/admin/users/${userId}/roles/${roleId}`);
  return data;
}

// ── Admin: Roles & Permissions ──

export interface RoleDetail extends Role {
  permissions: { id: number; name: string }[];
}

export async function listRoles(): Promise<RoleDetail[]> {
  const { data } = await apiClient.get<RoleDetail[]>("/admin/users/roles/");
  return data;
}

export async function createRole(name: string): Promise<RoleDetail> {
  const { data } = await apiClient.post<RoleDetail>("/admin/users/roles/", { name });
  return data;
}

export async function listPermissions(): Promise<{ id: number; name: string }[]> {
  const { data } = await apiClient.get<{ id: number; name: string }[]>("/admin/users/permissions/");
  return data;
}

export async function toggleJournalistStatus(userId: number): Promise<User> {
  const { data } = await apiClient.patch<User>(`/admin/users/${userId}/journalist-status`);
  return data;
}
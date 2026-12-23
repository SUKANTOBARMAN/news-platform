import { apiClient } from "@/api/client";
import type { LoginPayload, TokenResponse, User, UserCreatePayload } from "@/types";

export async function register(payload: UserCreatePayload): Promise<User> {
  const { data } = await apiClient.post<User>("/auth/register", payload);
  return data;
}

export async function login(payload: LoginPayload): Promise<TokenResponse> {
  const { data } = await apiClient.post<TokenResponse>("/auth/login", payload);
  return data;
}

export async function getMyProfile(): Promise<User> {
  const { data } = await apiClient.get<User>("/user/profile/me");
  return data;
}
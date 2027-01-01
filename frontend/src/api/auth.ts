import { apiClient } from "@/api/client";
import type { LoginPayload, SessionInfo, TokenResponse, User, UserCreatePayload } from "@/types";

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

export async function logoutRequest(refreshToken: string | null): Promise<void> {
  if (!refreshToken) return;
  await apiClient.post("/auth/logout", { refresh_token: refreshToken });
}

export async function logoutAll(): Promise<void> {
  await apiClient.post("/auth/logout-all");
}

export async function listSessions(): Promise<SessionInfo[]> {
  const { data } = await apiClient.get<SessionInfo[]>("/auth/sessions");
  return data;
}

export async function revokeSession(familyId: string): Promise<void> {
  await apiClient.delete(`/auth/sessions/${familyId}`);
}

export async function forgotPassword(email: string): Promise<void> {
  await apiClient.post("/auth/forgot-password", { email });
}

export async function resetPassword(token: string, new_password: string): Promise<void> {
  await apiClient.post("/auth/reset-password", { token, new_password });
}

export async function verifyEmail(token: string): Promise<void> {
  await apiClient.post("/auth/verify-email", { token });
}

export async function resendVerification(): Promise<void> {
  await apiClient.post("/auth/verify-email/resend");
}

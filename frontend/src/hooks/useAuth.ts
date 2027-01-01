import { clearOfflineData, isNetworkError, loadSnapshot, saveSnapshot } from "@/lib/offline";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";

import {
  getMyProfile,
  listSessions,
  login,
  logoutAll,
  logoutRequest,
  register,
  resendVerification,
  revokeSession,
} from "@/api/auth";
import { authStorage } from "@/lib/authStorage";
import type { LoginPayload, UserCreatePayload } from "@/types";

/**
 * বর্তমান লগইন-করা ইউজার -- token থাকলে profile fetch করে, না থাকলে null।
 * enabled: !!token দিয়ে নিশ্চিত করা হয়েছে token ছাড়া অহেতুক 401 রিকোয়েস্ট না যায়।
 */
export function useCurrentUser() {
  const token = authStorage.access();
  return useQuery({
    queryKey: ["currentUser"],
    queryFn: async () => {
      try {
        const me = await getMyProfile();
        saveSnapshot("me", 0, me);
        return me;
      } catch (e) {
        // অফলাইনে শেষ জানা প্রোফাইল (পারমিশনসহ) — এডিটর খুলতে পারার জন্য
        const snap = isNetworkError(e) ? loadSnapshot<Awaited<ReturnType<typeof getMyProfile>>>("me", 0) : null;
        if (snap) return snap;
        throw e;
      }
    },
    enabled: !!token,
    networkMode: "always",
    retry: false,
  });
}

export function useLogin() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  return useMutation({
    mutationFn: (payload: LoginPayload) => login(payload),
    onSuccess: (data) => {
      authStorage.set(data.access_token, data.refresh_token);
      queryClient.invalidateQueries({ queryKey: ["currentUser"] });
      navigate("/");
    },
  });
}

export function useRegister() {
  const navigate = useNavigate();
  return useMutation({
    mutationFn: (payload: UserCreatePayload) => register(payload),
    onSuccess: () => {
      navigate("/login?registered=1");
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  return () => {
    const rt = authStorage.refresh();
    // সার্ভারে সেশন বাতিল (ব্যর্থ হলেও লোকাল লগআউট হবে)
    void logoutRequest(rt).catch(() => undefined);
    authStorage.clear();
    void clearOfflineData();
    queryClient.setQueryData(["currentUser"], null);
    queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== "currentUser" });
    navigate("/");
  };
}

export function useSessions() {
  return useQuery({ queryKey: ["sessions"], queryFn: listSessions, enabled: !!authStorage.access() });
}

export function useRevokeSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (familyId: string) => revokeSession(familyId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["sessions"] }),
  });
}

export function useLogoutAll() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: logoutAll,
    onSuccess: () => {
      authStorage.clear();
      void clearOfflineData();
      queryClient.setQueryData(["currentUser"], null);
      navigate("/login");
    },
  });
}

export function useResendVerification() {
  return useMutation({ mutationFn: resendVerification });
}

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";

import { getMyProfile, login, register } from "@/api/auth";
import type { LoginPayload, UserCreatePayload } from "@/types";

/**
 * বর্তমান লগইন-করা ইউজার -- token থাকলে profile fetch করে, না থাকলে null।
 * enabled: !!token দিয়ে নিশ্চিত করা হয়েছে token ছাড়া অহেতুক 401 রিকোয়েস্ট না যায়।
 */
export function useCurrentUser() {
  const token = localStorage.getItem("access_token");
  return useQuery({
    queryKey: ["currentUser"],
    queryFn: getMyProfile,
    enabled: !!token,
    retry: false,
  });
}

export function useLogin() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  return useMutation({
    mutationFn: (payload: LoginPayload) => login(payload),
    onSuccess: (data) => {
      localStorage.setItem("access_token", data.access_token);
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
      navigate("/login");
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  return () => {
    localStorage.removeItem("access_token");
    queryClient.setQueryData(["currentUser"], null);
    navigate("/");
  };
}
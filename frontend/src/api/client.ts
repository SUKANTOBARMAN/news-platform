import axios, { type AxiosError, type InternalAxiosRequestConfig } from "axios";

import { AUTH_EXPIRED_EVENT, authStorage } from "@/lib/authStorage";

const baseURL = import.meta.env.VITE_API_BASE_URL ?? "/api/v1";

/**
 * কেন্দ্রীয় axios instance -- প্রতিটা API কল এই client দিয়ে যাবে, যাতে
 * base URL, auth token attach করা, error handling ইত্যাদি একবারই লেখা লাগে।
 */
export const apiClient = axios.create({
  baseURL,
  headers: {
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.request.use((config) => {
  const token = authStorage.access();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// একসঙ্গে অনেক 401 এলে রিফ্রেশ হবে একবারই (single-flight)
let refreshing: Promise<string> | null = null;

function refreshAccessToken(): Promise<string> {
  if (!refreshing) {
    const rt = authStorage.refresh();
    if (!rt) return Promise.reject(new Error("no refresh token"));
    refreshing = axios
      .post(`${baseURL}/auth/refresh`, { refresh_token: rt })
      .then(({ data }) => {
        authStorage.set(data.access_token, data.refresh_token);
        return data.access_token as string;
      })
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

type Retriable = InternalAxiosRequestConfig & { _retried?: boolean };

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as Retriable | undefined;
    const hadToken = !!original?.headers?.Authorization;
    const isAuthCall = original?.url?.startsWith("/auth/");
    if (error.response?.status === 401 && original && hadToken && !isAuthCall && !original._retried) {
      original._retried = true;
      try {
        const token = await refreshAccessToken();
        original.headers.Authorization = `Bearer ${token}`;
        return apiClient(original);
      } catch {
        // রিফ্রেশও ব্যর্থ — সেশন শেষ; পেজ রিলোড ছাড়াই লগইনে পাঠানো হবে (ড্রাফট হারায় না)
        authStorage.clear();
        window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
      }
    }
    return Promise.reject(error);
  },
);

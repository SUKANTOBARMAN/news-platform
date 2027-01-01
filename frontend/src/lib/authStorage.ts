/** access/refresh টোকেন রাখার একমাত্র জায়গা */
export const authStorage = {
  access: () => localStorage.getItem("access_token"),
  refresh: () => localStorage.getItem("refresh_token"),
  set(access: string, refresh?: string | null) {
    localStorage.setItem("access_token", access);
    if (refresh) localStorage.setItem("refresh_token", refresh);
  },
  clear() {
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
  },
};

export const AUTH_EXPIRED_EVENT = "auth:expired";

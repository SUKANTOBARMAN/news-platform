import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import App from "./App";
import { UiFeedbackProvider } from "@/components/common/UiFeedback";
import "./index.css";
import "./styles/theme.css";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <UiFeedbackProvider>
          <App />
        </UiFeedbackProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);

// অফলাইন: শুধু প্রোডাকশন বিল্ডে সার্ভিস-ওয়ার্কার (স্ট্যাটিক ফাইল ক্যাশ)
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  });
}

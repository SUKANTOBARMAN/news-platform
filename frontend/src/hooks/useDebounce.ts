import { useEffect, useRef } from "react";

/**
 * callback-কে debounce করে -- delay মিলিসেকেন্ডের মধ্যে বারবার কল হলে শুধু
 * শেষবারেরটাই কার্যকর হয়। Autosave-এর জন্য দরকার, নাহলে প্রতিটা কিস্ট্রোকে
 * API কল যেত।
 */
export function useDebouncedCallback<T extends (...args: never[]) => void>(
  callback: T,
  delay: number,
): T {
  const timeoutRef = useRef<ReturnType<typeof setTimeout>>();
  const callbackRef = useRef(callback);
  callbackRef.current = callback;

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  return ((...args: Parameters<T>) => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => callbackRef.current(...args), delay);
  }) as T;
}
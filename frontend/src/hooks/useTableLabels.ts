import { useEffect, type RefObject } from "react";

/**
 * মোবাইলে টেবিল কার্ড হয়ে যায় (CSS দিয়ে)। প্রতিটা ঘরের পাশে কলামের নাম দেখাতে
 * <td data-label="..."> লাগে -- এই হুক নিজে নিজে <th> থেকে সেটা বসিয়ে দেয়,
 * তাই ২০+ পেজের কোনোটা আলাদা করে বদলাতে হয় না। নতুন লোড হওয়া টেবিলও ধরে
 * (MutationObserver)।
 */
export function useTableLabels(containerRef: RefObject<HTMLElement>) {
  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    function label(table: HTMLTableElement) {
      const heads = Array.from(table.querySelectorAll("thead th")).map((th) => (th.textContent ?? "").trim());
      if (!heads.length) return;
      table.querySelectorAll("tbody tr").forEach((tr) => {
        let col = 0;
        Array.from(tr.children).forEach((cell) => {
          if (!(cell instanceof HTMLTableCellElement)) return;
          if (cell.tagName === "TD" && !cell.hasAttribute("data-label")) {
            cell.setAttribute("data-label", heads[col] ?? "");
          }
          col += cell.colSpan || 1;
        });
      });
    }

    function run() {
      root!.querySelectorAll("table").forEach((t) => label(t as HTMLTableElement));
    }

    run();
    const obs = new MutationObserver(run);
    obs.observe(root, { childList: true, subtree: true });
    return () => obs.disconnect();
  }, [containerRef]);
}

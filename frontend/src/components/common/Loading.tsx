import "./states.css";

/** লোডিং স্কেলিটন — কনটেন্ট আসার আগে জায়গা ধরে রাখে (লেআউট লাফায় না) */
export default function Loading() {
  return (
    <div className="skeleton loading" role="status" aria-live="polite">
      <span className="sr-only">লোড হচ্ছে...</span>
      <div className="skeleton-line is-title" />
      <div className="skeleton-line" />
      <div className="skeleton-line w-90" />
      <div className="skeleton-line w-70" />
    </div>
  );
}

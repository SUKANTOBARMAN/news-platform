import "./states.css";

interface ErrorMessageProps {
  message?: string;
  /** দিলে "আবার চেষ্টা করুন" বোতাম দেখাবে */
  onRetry?: () => void;
}

export default function ErrorMessage({ message = "কিছু একটা সমস্যা হয়েছে।", onRetry }: ErrorMessageProps) {
  return (
    <div className="error-message state-error" role="alert">
      <strong>লোড করা যায়নি</strong>
      <p>{message}</p>
      {onRetry && (
        <button type="button" className="state-btn is-ghost" onClick={onRetry}>
          আবার চেষ্টা করুন
        </button>
      )}
    </div>
  );
}

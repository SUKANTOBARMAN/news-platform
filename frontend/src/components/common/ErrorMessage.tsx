interface ErrorMessageProps {
  message?: string;
}

export default function ErrorMessage({ message = "কিছু একটা সমস্যা হয়েছে।" }: ErrorMessageProps) {
  return <div className="error-message">{message}</div>;
}
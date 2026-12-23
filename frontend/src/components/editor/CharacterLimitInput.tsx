interface CharacterLimitInputProps {
  value: string;
  onChange: (value: string) => void;
  maxLength: number;
  placeholder?: string;
  multiline?: boolean;
  label: string;
}

export default function CharacterLimitInput({
  value,
  onChange,
  maxLength,
  placeholder,
  multiline,
  label,
}: CharacterLimitInputProps) {
  const remaining = maxLength - value.length;
  const isWarning = remaining <= maxLength * 0.15 && remaining >= 0;
  const isOver = remaining < 0;

  return (
    <label className="char-limit-field">
      <span className="char-limit-label-row">
        <span>{label}</span>
        <span
          className={`char-limit-counter ${isOver ? "char-limit-over" : isWarning ? "char-limit-warning" : ""}`}
        >
          {value.length}/{maxLength}
        </span>
      </span>
      {multiline ? (
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          rows={2}
          className={isOver ? "char-limit-input-over" : ""}
        />
      ) : (
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={isOver ? "char-limit-input-over" : ""}
        />
      )}
    </label>
  );
}
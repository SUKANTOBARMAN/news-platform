interface EditorThemeToggleProps {
  theme: "light" | "dark";
  onToggle: () => void;
}

export default function EditorThemeToggle({ theme, onToggle }: EditorThemeToggleProps) {
  return (
    <button type="button" className="toolbar-btn" onClick={onToggle} title="থিম বদলাও">
      {theme === "light" ? "🌙" : "☀️"}
    </button>
  );
}
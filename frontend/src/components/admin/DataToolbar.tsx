import "./dataPages.css";

export interface ToolbarChip {
  key: string;
  label: string;
}

interface DataToolbarProps {
  search: string;
  onSearch: (v: string) => void;
  placeholder?: string;
  chips?: ToolbarChip[];
  activeChip?: string;
  onChip?: (key: string) => void;
}

/** সার্চ বক্স + ফিল্টার চিপ */
export default function DataToolbar({ search, onSearch, placeholder = "খুঁজুন…", chips, activeChip, onChip }: DataToolbarProps) {
  return (
    <div className="data-toolbar">
      {placeholder !== "" && (
      <label className="data-search">
        <span aria-hidden="true">⌕</span>
        <input type="search" value={search} onChange={(e) => onSearch(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
      </label>
      )}
      {chips && (
        <div className="data-chips" role="group">
          {chips.map((c) => (
            <button key={c.key} type="button" className={`data-chip ${activeChip === c.key ? "is-on" : ""}`} onClick={() => onChip?.(c.key)}>
              {c.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

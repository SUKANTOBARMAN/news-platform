import { useState } from "react";

import EditDrawer, { type EditField } from "@/components/admin/EditDrawer";
import RowActions from "@/components/admin/RowActions";
import { integrityManage } from "@/api/manage";
import { useManageAction, useRefreshAfter } from "@/hooks/admin/useManage";
import { useAddCorrection, useCorrections } from "@/hooks/useIntegrity";
import { formatDateTime } from "@/lib/utils";

interface CorrectionsPanelProps {
  articleId: number;
}

const CORRECTION_TYPES = [
  { value: "correction", label: "সংশোধনী" },
  { value: "clarification", label: "ব্যাখ্যা" },
  { value: "retraction", label: "প্রত্যাহার" },
  { value: "update", label: "আপডেট" },
];

const FIELDS: EditField[] = [
  { key: "correction_type", label: "ধরন", type: "select", options: CORRECTION_TYPES },
  { key: "editor_note", label: "এডিটর নোট (পাঠক দেখবে)", type: "textarea" },
  { key: "original_text", label: "আগের টেক্সট" },
  { key: "corrected_text", label: "সংশোধিত টেক্সট" },
  { key: "is_significant", label: "গুরুত্বপূর্ণ সংশোধনী", type: "checkbox" },
];

export default function CorrectionsPanel({ articleId }: CorrectionsPanelProps) {
  const run = useManageAction();
  const refresh = useRefreshAfter();
  const [editing, setEditing] = useState<Record<string, unknown> | null>(null);
  const { data: corrections } = useCorrections(articleId);
  const addMutation = useAddCorrection(articleId);

  const [showForm, setShowForm] = useState(false);
  const [editorNote, setEditorNote] = useState("");
  const [originalText, setOriginalText] = useState("");
  const [correctedText, setCorrectedText] = useState("");
  const [correctionType, setCorrectionType] = useState("correction");
  const [isSignificant, setIsSignificant] = useState(false);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    addMutation.mutate(
      {
        editor_note: editorNote || undefined,
        original_text: originalText || undefined,
        corrected_text: correctedText || undefined,
        correction_type: correctionType,
        is_significant: isSignificant,
      },
      {
        onSuccess: () => {
          setEditorNote("");
          setOriginalText("");
          setCorrectedText("");
          setIsSignificant(false);
          setShowForm(false);
        },
      },
    );
  }

  return (
    <div className="corrections-panel">
      <div className="corrections-panel-header">
        <h3>সংশোধনী ({corrections?.length ?? 0})</h3>
        <button className="btn-secondary" onClick={() => setShowForm(!showForm)}>
          {showForm ? "বাতিল" : "+ সংশোধনী যোগ করো"}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="correction-form">
          <label>
            ধরন
            <select value={correctionType} onChange={(e) => setCorrectionType(e.target.value)}>
              {CORRECTION_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            এডিটর নোট (পাঠক দেখবে)
            <textarea
              value={editorNote}
              onChange={(e) => setEditorNote(e.target.value)}
              rows={2}
              placeholder="যেমন: একটা পরিসংখ্যান ভুল ছিল, সংশোধন করা হয়েছে"
            />
          </label>
          <label>
            আগের টেক্সট (ঐচ্ছিক)
            <input value={originalText} onChange={(e) => setOriginalText(e.target.value)} />
          </label>
          <label>
            সংশোধিত টেক্সট (ঐচ্ছিক)
            <input value={correctedText} onChange={(e) => setCorrectedText(e.target.value)} />
          </label>
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={isSignificant}
              onChange={(e) => setIsSignificant(e.target.checked)}
            />
            গুরুত্বপূর্ণ সংশোধনী (আর্টিকেলে prominently দেখানো হবে)
          </label>

          {addMutation.isError && <p className="form-error">সংশোধনী যোগ করা যায়নি।</p>}

          <button type="submit" className="btn-primary" disabled={addMutation.isPending}>
            {addMutation.isPending ? "যোগ হচ্ছে..." : "সংশোধনী প্রকাশ করো"}
          </button>
        </form>
      )}

      <div className="corrections-history">
        {corrections?.map((c) => (
          <div key={c.id} className={`correction-item ${c.is_significant ? "correction-significant" : ""}`}>
            <span className="correction-type-label">{c.correction_type}</span>
            {c.editor_note && <p>{c.editor_note}</p>}
            <span className="correction-time">{formatDateTime(c.published_at)}</span>
            <RowActions
              onEdit={() => setEditing(c as unknown as Record<string, unknown>)}
              menu={[
                {
                  label: "মুছুন",
                  danger: true,
                  onClick: () => run({ title: "সংশোধনী মুছবেন?", message: "পাঠকের কাছ থেকেও এই সংশোধনী সরে যাবে। স্বচ্ছতার স্বার্থে সাধারণত না মোছাই ভালো।", confirmLabel: "মুছুন", action: () => integrityManage.deleteCorrection(c.id), success: "সংশোধনী মোছা হয়েছে" }),
                },
              ]}
            />
          </div>
        ))}
      </div>
    <EditDrawer
        open={editing !== null}
        title="সংশোধনী সম্পাদনা"
        fields={FIELDS}
        initial={editing}
        onSave={(v) => refresh(integrityManage.updateCorrection(Number(editing?.id), v))}
        onClose={() => setEditing(null)}
      />
    </div>
  );
}

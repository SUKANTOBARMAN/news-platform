import { useState } from "react";
import { Link } from "react-router-dom";

import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useCreateWireSource, useWireSources } from "@/hooks/useWireSyndication";

const SOURCE_TYPES = ["ap", "reuters", "bss", "custom"];

export default function WireSourcesIndexPage() {
  const { data: sources, isLoading, isError } = useWireSources();
  const createMutation = useCreateWireSource();

  const [name, setName] = useState("");
  const [sourceType, setSourceType] = useState("bss");

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    createMutation.mutate({ name, sourceType }, { onSuccess: () => setName("") });
  }

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage />;

  return (
    <div className="admin-index-page">
      <div className="admin-index-header">
        <h2>ওয়্যার সোর্স</h2>
        <Link to="/editorial/wire/ingestions" className="btn-primary">
          ইনজেশন কিউ দেখো
        </Link>
      </div>

      <form onSubmit={handleCreate} className="inline-create-form">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="যেমন: BSS" required />
        <select value={sourceType} onChange={(e) => setSourceType(e.target.value)}>
          {SOURCE_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <button type="submit" className="btn-primary" disabled={createMutation.isPending}>
          {createMutation.isPending ? "তৈরি হচ্ছে..." : "+ সোর্স যোগ করো"}
        </button>
      </form>

      <table className="admin-table">
        <thead>
          <tr>
            <th>নাম</th>
            <th>ধরন</th>
            <th>স্ট্যাটাস</th>
          </tr>
        </thead>
        <tbody>
          {sources?.map((source) => (
            <tr key={source.id}>
              <td>{source.name}</td>
              <td>{source.source_type}</td>
              <td>{source.is_active ? "সক্রিয়" : "নিষ্ক্রিয়"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {sources?.length === 0 && <p>এখনো কোনো ওয়্যার সোর্স তৈরি করা হয়নি।</p>}
    </div>
  );
}
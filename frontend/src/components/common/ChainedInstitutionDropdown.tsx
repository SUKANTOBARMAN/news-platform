import { useInstitutions, useInstitutionTypes } from "@/hooks/useInstitutions";

interface ChainedInstitutionDropdownProps {
  typeId: number;
  institutionId: number;
  onTypeChange: (typeId: number) => void;
  onInstitutionChange: (institutionId: number) => void;
}

/**
 * ক্লাসিক dependent/chained dropdown: প্রথমটায় টাইপ বেছে নিলে দ্বিতীয়টা
 * সাথে সাথে (কোনো পেজ রিফ্রেশ ছাড়াই) সেই টাইপের প্রতিষ্ঠান দিয়ে ভরে যায়।
 * useInstitutions(typeId) hook-ই AJAX কলটা করে, typeId বদলালে নিজে থেকে
 * রি-ফেচ হয়।
 */
export default function ChainedInstitutionDropdown({
  typeId,
  institutionId,
  onTypeChange,
  onInstitutionChange,
}: ChainedInstitutionDropdownProps) {
  const { data: types, isLoading: typesLoading } = useInstitutionTypes();
  const { data: institutions, isLoading: institutionsLoading } = useInstitutions(typeId);

  function handleTypeChange(newTypeId: number) {
    onTypeChange(newTypeId);
    onInstitutionChange(0); // টাইপ বদলালে আগের প্রতিষ্ঠান বাতিল
  }

  return (
    <div className="chained-dropdown">
      <label className="cat-step">
        <span className="cat-step-num">১</span>
        প্রতিষ্ঠানের ধরন
        <select
          value={typeId}
          onChange={(e) => handleTypeChange(Number(e.target.value))}
          disabled={typesLoading}
        >
          <option value={0}>-- বেছে নাও --</option>
          {types?.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>

      {typeId > 0 && (
        <label className="cat-step cat-step-sub">
          <span className="cat-step-num">২</span>
          প্রতিষ্ঠান
          <select
            value={institutionId}
            onChange={(e) => onInstitutionChange(Number(e.target.value))}
            disabled={institutionsLoading}
          >
            <option value={0}>{institutionsLoading ? "লোড হচ্ছে..." : "-- বেছে নাও --"}</option>
            {institutions?.map((inst) => (
              <option key={inst.id} value={inst.id}>
                {inst.name}
                {inst.district ? ` (${inst.district})` : ""}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}
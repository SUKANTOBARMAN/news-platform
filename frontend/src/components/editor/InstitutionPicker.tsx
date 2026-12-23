import { useEffect, useState } from "react";

import ChainedInstitutionDropdown from "@/components/common/ChainedInstitutionDropdown";
import { useUpdateArticleMeta } from "@/hooks/useEditorialArticles";
import { useAllInstitutions } from "@/hooks/useInstitutions";

interface InstitutionPickerProps {
  articleId: number;
  currentInstitutionId: number | null;
}

export default function InstitutionPicker({ articleId, currentInstitutionId }: InstitutionPickerProps) {
  const { data: allInstitutions } = useAllInstitutions();
  const updateMutation = useUpdateArticleMeta(articleId);

  const currentInstitution = allInstitutions?.find((i) => i.id === currentInstitutionId);
  const [typeId, setTypeId] = useState(currentInstitution?.institution_type_id ?? 0);
  const [institutionId, setInstitutionId] = useState(currentInstitutionId ?? 0);

  useEffect(() => {
    if (currentInstitution) {
      setTypeId(currentInstitution.institution_type_id);
      setInstitutionId(currentInstitution.id);
    }
  }, [currentInstitution]);

  function handleInstitutionChange(id: number) {
    setInstitutionId(id);
    updateMutation.mutate({ institution_id: id || null });
  }

  return (
    <ChainedInstitutionDropdown
      typeId={typeId}
      institutionId={institutionId}
      onTypeChange={setTypeId}
      onInstitutionChange={handleInstitutionChange}
    />
  );
}
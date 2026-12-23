import { useState } from "react";
import "@/pages/admin/adminExtras.css"

import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useAddInstitutionDomain, useCreateInstitution, useInstitutions, usePlansAdmin } from "@/hooks/admin/usePlansAdmin";

export default function InstitutionsIndexPage() {
  const { data: institutions, isLoading, isError } = useInstitutions();
  const { data: plans } = usePlansAdmin();
  const createMutation = useCreateInstitution();
  const addDomainMutation = useAddInstitutionDomain();

  const [orgName, setOrgName] = useState("");
  const [planId, setPlanId] = useState(0);
  const [seats, setSeats] = useState(100);
  const [domainInputs, setDomainInputs] = useState<Record<number, string>>({});

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    createMutation.mutate(
      { organizationName: orgName, planId, seatsAllowed: seats },
      {
        onSuccess: () => {
          setOrgName("");
          setPlanId(0);
        },
      },
    );
  }

  function handleAddDomain(institutionId: number) {
    const domainName = domainInputs[institutionId];
    if (!domainName) return;
    addDomainMutation.mutate(
      { institutionId, domainName },
      { onSuccess: () => setDomainInputs({ ...domainInputs, [institutionId]: "" }) },
    );
  }

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage />;

  return (
    <div className="admin-index-page">
      <h2>ইনস্টিটিউশনাল অ্যাকাউন্ট (B2B)</h2>

      <form onSubmit={handleCreate} className="admin-form">
        <label>
          প্রতিষ্ঠানের নাম
          <input value={orgName} onChange={(e) => setOrgName(e.target.value)} required />
        </label>
        <label>
          প্ল্যান
          <select value={planId} onChange={(e) => setPlanId(Number(e.target.value))} required>
            <option value={0}>-- বেছে নাও --</option>
            {plans?.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          সিট সংখ্যা
          <input type="number" value={seats} onChange={(e) => setSeats(Number(e.target.value))} />
        </label>
        <button type="submit" className="btn-primary" disabled={createMutation.isPending || planId === 0}>
          {createMutation.isPending ? "তৈরি হচ্ছে..." : "+ প্রতিষ্ঠান যোগ করো"}
        </button>
      </form>

      {addDomainMutation.isError && (
        <p className="form-error">ডোমেইন যোগ করা যায়নি — অন্য প্রতিষ্ঠানে নিবন্ধিত থাকতে পারে।</p>
      )}

      <div className="institutions-list">
        {institutions?.map((inst) => (
          <div key={inst.id} className="institution-card">
            <h3>{inst.organization_name}</h3>
            <p>সিট: {inst.seats_allowed}</p>

            <div className="domain-badges">
              {inst.domains.map((d) => (
                <span key={d.id} className="domain-badge">
                  @{d.domain_name}
                </span>
              ))}
            </div>

            <div className="inline-create-form">
              <input
                value={domainInputs[inst.id] ?? ""}
                onChange={(e) => setDomainInputs({ ...domainInputs, [inst.id]: e.target.value })}
                placeholder="du.ac.bd"
              />
              <button
                className="btn-secondary"
                onClick={() => handleAddDomain(inst.id)}
                disabled={addDomainMutation.isPending}
              >
                + ডোমেইন যোগ করো
              </button>
            </div>
          </div>
        ))}
      </div>
      {institutions?.length === 0 && <p>এখনো কোনো প্রতিষ্ঠান তৈরি করা হয়নি।</p>}
    </div>
  );
}
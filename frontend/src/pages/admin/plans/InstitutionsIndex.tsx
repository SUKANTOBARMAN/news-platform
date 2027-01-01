import { useState } from "react";
import "@/pages/admin/adminExtras.css"

import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import EditDrawer, { type EditField } from "@/components/admin/EditDrawer";
import RowActions from "@/components/admin/RowActions";
import { billingManage } from "@/api/manage";
import { useManageAction, useRefreshAfter } from "@/hooks/admin/useManage";
import { useAddInstitutionDomain, useCreateInstitution, useInstitutions, usePlansAdmin } from "@/hooks/admin/usePlansAdmin";

const FIELDS: EditField[] = [
  { key: "organization_name", label: "প্রতিষ্ঠানের নাম", required: true },
  { key: "seats_allowed", label: "সিট সংখ্যা", type: "number" },
  { key: "is_active", label: "সক্রিয়", type: "checkbox" },
];

function SeatBar({ used, total }: { used: number; total: number }) {
  const pct = total > 0 ? Math.min(100, Math.round((used / total) * 100)) : 0;
  const tone = used > total ? "is-over" : pct >= 90 ? "is-warn" : "is-ok";
  return (
    <div className="seat-bar" title={`${used} / ${total}`}>
      <div className="seat-bar-head">
        <span>সিট ব্যবহার</span>
        <b>{used.toLocaleString("bn-BD")} / {total.toLocaleString("bn-BD")}</b>
      </div>
      <div className="seat-bar-track">
        <div className={`seat-bar-fill ${tone}`} style={{ width: `${pct}%` }} />
      </div>
      {used > total && <p className="seat-bar-note">নির্ধারিত সিটের চেয়ে বেশি ইউজার — সিট বাড়ান।</p>}
    </div>
  );
}

export default function InstitutionsIndexPage() {
  const run = useManageAction();
  const refresh = useRefreshAfter();
  const [editing, setEditing] = useState<Record<string, unknown> | null>(null);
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
            <div className="institution-head">
              <h3>
                {inst.organization_name}
                {!inst.is_active && <span className="st-badge"> নিষ্ক্রিয়</span>}
              </h3>
              <RowActions
                onEdit={() => setEditing(inst as unknown as Record<string, unknown>)}
                menu={[
                  {
                    label: inst.is_active ? "নিষ্ক্রিয় করুন" : "সক্রিয় করুন",
                    onClick: () =>
                      run({
                        title: inst.is_active ? "প্রতিষ্ঠান নিষ্ক্রিয় করবেন?" : undefined,
                        message: "নিষ্ক্রিয় থাকলে এই ডোমেইনের ইউজাররা প্রতিষ্ঠানের সুবিধা পাবে না।",
                        confirmLabel: "নিষ্ক্রিয় করুন",
                        action: () => billingManage.updateInstitution(inst.id, { is_active: !inst.is_active }),
                        success: inst.is_active ? "নিষ্ক্রিয় হয়েছে" : "সক্রিয় হয়েছে",
                      }),
                  },
                ]}
              />
            </div>
            <SeatBar used={inst.seats_used ?? 0} total={inst.seats_allowed} />

            <div className="domain-badges">
              {inst.domains.map((d) => (
                <span key={d.id} className="domain-badge">
                  @{d.domain_name}
                  <button
                    type="button"
                    className="domain-x"
                    aria-label={`${d.domain_name} সরান`}
                    onClick={() =>
                      run({
                        title: "ডোমেইন সরাবেন?",
                        message: `@${d.domain_name}-এর ইউজাররা আর এই প্রতিষ্ঠানের সুবিধা পাবে না।`,
                        confirmLabel: "সরান",
                        action: () => billingManage.removeInstitutionDomain(inst.id, d.id),
                        success: "ডোমেইন সরানো হয়েছে",
                      })
                    }
                  >
                    ×
                  </button>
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
      <EditDrawer
        open={editing !== null}
        title="প্রতিষ্ঠান সম্পাদনা"
        fields={FIELDS}
        initial={editing}
        onSave={(v) => refresh(billingManage.updateInstitution(Number(editing?.id), v))}
        onClose={() => setEditing(null)}
      />
      {institutions?.length === 0 && <p>এখনো কোনো প্রতিষ্ঠান তৈরি করা হয়নি।</p>}
    </div>
  );
}
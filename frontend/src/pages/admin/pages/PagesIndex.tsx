import { Link } from "react-router-dom";

import RowActions from "@/components/admin/RowActions";
import StatusBadge from "@/components/admin/StatusBadge";
import "@/components/admin/dataPages.css";
import EmptyState from "@/components/common/EmptyState";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import { useConfirm, useToast } from "@/components/common/UiFeedback";
import { useAdminPages, useDeletePage, useUpdatePageById } from "@/hooks/admin/useSettingsAdmin";

export default function PagesIndexPage() {
  const { data: pages, isLoading, isError, refetch } = useAdminPages();
  const updateMutation = useUpdatePageById();
  const toast = useToast();
  const confirm = useConfirm();
  const deleteMutation = useDeletePage();

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage onRetry={() => refetch()} />;

  const list = pages ?? [];

  return (
    <div className="admin-index-page is-wide">
      <div className="data-head">
        <div>
          <h2>
            স্ট্যাটিক পেজ<span className="count">{list.length.toLocaleString("bn-BD")}টি</span>
          </h2>
          <p>আমাদের সম্পর্কে, গোপনীয়তা নীতি, শর্তাবলি — সাইটের স্থায়ী পেজ</p>
        </div>
        <Link to="/admin/pages/new" className="btn-primary">
          + নতুন পেজ
        </Link>
      </div>

      {list.length === 0 ? (
        <EmptyState title="এখনো কোনো পেজ নেই" hint="প্রথম পেজ তৈরি করুন।" actionTo="/admin/pages/new" actionLabel="নতুন পেজ" />
      ) : (
        <div className="data-box">
          <table className="admin-table dt">
            <thead>
              <tr>
                <th>পেজ</th>
                <th>অবস্থা</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id}>
                  <td>
                    <div className="cell-stack">
                      <Link to={`/admin/pages/${p.id}/edit`}>
                        <b>{p.title}</b>
                      </Link>
                      <small>/page/{p.slug}</small>
                    </div>
                  </td>
                  <td>
                    <StatusBadge status={p.is_active ? "active" : "draft"} label={p.is_active ? "প্রকাশিত" : "খসড়া"} />
                  </td>
                  <td>
                    <RowActions
                      editTo={`/admin/pages/${p.id}/edit`}
                      menu={[
                        { label: "সাইটে দেখুন", onClick: () => window.open(`/page/${p.slug}`, "_blank") },
                        {
                          label: p.is_active ? "খসড়ায় নিন" : "প্রকাশ করুন",
                          onClick: () =>
                            updateMutation.mutate(
                              { id: p.id, payload: { is_active: !p.is_active } },
                              { onSuccess: () => toast.success(p.is_active ? "খসড়ায় নেওয়া হয়েছে" : "প্রকাশ হয়েছে") },
                            ),
                        },
                        {
                          label: "মুছে ফেলুন",
                          danger: true,
                          onClick: async () => {
                            if (await confirm({ title: "পেজটি মুছবেন?", message: `"${p.title}" স্থায়ীভাবে মুছে যাবে।`, confirmLabel: "মুছুন" }))
                              deleteMutation.mutate(p.id, { onSuccess: () => toast.success("পেজ মোছা হয়েছে"), onError: () => toast.error("মোছা যায়নি") });
                          },
                        },
                      ]}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

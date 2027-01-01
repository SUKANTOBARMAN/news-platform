import { Link, useNavigate } from "react-router-dom";

import PlanForm from "@/pages/admin/plans/PlanForm";
import "@/components/admin/dataPages.css";

export default function PlanCreatePage() {
  const navigate = useNavigate();
  return (
    <div className="admin-form-page">
      <div className="admin-form-header">
        <h2>নতুন প্ল্যান</h2>
        <Link to="/admin/plans">← তালিকায় ফিরে যাও</Link>
      </div>
      <PlanForm onDone={() => navigate("/admin/plans")} onCancel={() => navigate("/admin/plans")} />
    </div>
  );
}

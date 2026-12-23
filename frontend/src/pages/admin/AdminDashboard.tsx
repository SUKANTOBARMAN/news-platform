import { Link } from "react-router-dom";

export default function AdminDashboardPage() {
  return (
    <div>
      <h2>অ্যাডমিন ড্যাশবোর্ড</h2>
      <div className="admin-dashboard-grid">
        <Link to="/admin/revenue" className="admin-dashboard-card">
          <h3>রেভিনিউ</h3>
          <p>টপ আর্টিকেল, পারফরম্যান্স স্ন্যাপশট</p>
        </Link>
        <Link to="/admin/users" className="admin-dashboard-card">
          <h3>ইউজার</h3>
          <p>ইউজার তালিকা, রোল অ্যাসাইনমেন্ট</p>
        </Link>
        <Link to="/admin/roles" className="admin-dashboard-card">
          <h3>রোল</h3>
          <p>রোল তৈরি ও ম্যানেজমেন্ট</p>
        </Link>
        <Link to="/admin/categories" className="admin-dashboard-card">
          <h3>ক্যাটাগরি</h3>
          <p>ক্যাটাগরি তৈরি, এডিট ও মুছে ফেলা</p>
        </Link>
        <Link to="/admin/tags" className="admin-dashboard-card">
          <h3>ট্যাগ</h3>
          <p>ট্যাগ ম্যানেজমেন্ট</p>
        </Link>
        <Link to="/admin/plans" className="admin-dashboard-card">
          <h3>প্ল্যান</h3>
          <p>সাবস্ক্রিপশন প্ল্যান ম্যানেজমেন্ট</p>
        </Link>
        <Link to="/admin/tickets" className="admin-dashboard-card">
          <h3>সাপোর্ট টিকেট</h3>
          <p>কাস্টমার সাপোর্ট ম্যানেজমেন্ট</p>
        </Link>
        <Link to="/admin/ad-campaigns" className="admin-dashboard-card">
          <h3>বিজ্ঞাপন</h3>
          <p>ক্যাম্পেইন ও জোন ম্যানেজমেন্ট</p>
        </Link>
      </div>
    </div>
  );
}
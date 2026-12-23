import { Link } from "react-router-dom";
import "@/pages/editorial/newsroom.css"
export default function EditorialDashboardPage() {
  return (
    <div className="editorial-dashboard">
      <h2>নিউজরুম ড্যাশবোর্ড</h2>
      <div className="dashboard-actions">
        <Link to="/editorial/articles/new" className="btn-primary">
          + নতুন আর্টিকেল লেখো
        </Link>
      </div>

      <div className="admin-dashboard-grid">
        <Link to="/editorial/newsroom/desks" className="admin-dashboard-card">
          <h3>ডেস্ক</h3>
          <p>এডিটোরিয়াল ডেস্ক ম্যানেজমেন্ট</p>
        </Link>
        <Link to="/editorial/review-queue" className="admin-dashboard-card">
          <h3>রিভিউ কিউ</h3>
          <p>সাংবাদিকদের জমা দেওয়া আর্টিকেল রিভিউ ও পাবলিশ করো</p>
        </Link>
        <Link to="/editorial/newsroom/pitches" className="admin-dashboard-card">
          <h3>স্টোরি পিচ</h3>
          <p>পিচ পাঠাও, রিভিউ করো, অ্যাসাইন করো</p>
        </Link>
        <Link to="/editorial/newsroom/my-assignments" className="admin-dashboard-card">
          <h3>আমার অ্যাসাইনমেন্ট</h3>
          <p>তোমাকে দেওয়া অ্যাসাইনমেন্ট দেখো</p>
        </Link>
        <Link to="/editorial/media" className="admin-dashboard-card">
          <h3>মিডিয়া লাইব্রেরি</h3>
          <p>আপলোড করা ছবি দেখো</p>
        </Link>
        <Link to="/podcasts/new" className="admin-dashboard-card">
          <h3>নতুন পডকাস্ট</h3>
          <p>পডকাস্ট শো শুরু করো</p>
        </Link>
        <Link to="/live/new" className="admin-dashboard-card">
          <h3>লাইভ কভারেজ</h3>
          <p>নতুন লাইভ ইভেন্ট শুরু করো</p>
        </Link>
        <Link to="/editorial/factchecks" className="admin-dashboard-card">
          <h3>ফ্যাক্ট-চেক</h3>
          <p>দাবি যাচাই করে প্রকাশ করো</p>
        </Link>
        <Link to="/editorial/wire" className="admin-dashboard-card">
          <h3>ওয়্যার ইনজেশন</h3>
          <p>বাইরের নিউজ ওয়্যার থেকে কনটেন্ট রিভিউ করো</p>
        </Link>
      </div>
    </div>
  );
}
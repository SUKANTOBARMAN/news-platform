interface SocialPreviewCardsProps {
  title: string;
  description: string;
  imageUrl: string | null;
  siteName: string;
}

export default function SocialPreviewCards({ title, description, imageUrl, siteName }: SocialPreviewCardsProps) {
  return (
    <div className="social-preview-cards">
      <p className="sidebar-panel-label">শেয়ার প্রিভিউ</p>

      <div className="preview-card google-preview">
        <span className="preview-label">Google</span>
        <p className="google-preview-title">{title || "শিরোনাম দেওয়া হয়নি"}</p>
        <p className="google-preview-url">{siteName.toLowerCase().replace(/\s/g, "")}.com</p>
        <p className="google-preview-desc">{description || "মেটা ডেসক্রিপশন দেওয়া হয়নি।"}</p>
      </div>

      <div className="preview-card social-preview-card">
        <span className="preview-label">Facebook / X</span>
        {imageUrl ? <img src={imageUrl} alt="" className="social-preview-image" /> : <div className="social-preview-image-placeholder">কোনো ছবি নেই</div>}
        <div className="social-preview-text">
          <p className="social-preview-title-text">{title || "শিরোনাম দেওয়া হয়নি"}</p>
          <p className="social-preview-desc-text">{description || "বিবরণ দেওয়া হয়নি।"}</p>
          <p className="social-preview-domain">{siteName}</p>
        </div>
      </div>
    </div>
  );
}
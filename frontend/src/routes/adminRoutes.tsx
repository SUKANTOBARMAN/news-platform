import { Route } from "react-router-dom";

import AdminDashboardPage from "@/pages/admin/AdminDashboard";
import AdCampaignCreatePage from "@/pages/admin/ads/AdCampaignCreate";
import AdCampaignsIndexPage from "@/pages/admin/ads/AdCampaignsIndex";
import AdZonesIndexPage from "@/pages/admin/ads/AdZonesIndex";
import CategoriesIndexPage from "@/pages/admin/categories/CategoriesIndex";
import CategoryCreatePage from "@/pages/admin/categories/CategoryCreate";
import CategoryEditPage from "@/pages/admin/categories/CategoryEdit";
import ClassifiedCategoriesIndexPage from "@/pages/admin/classifieds/ClassifiedCategoriesIndex";
import ContractsIndexPage from "@/pages/admin/circulation/ContractsIndex";
import InvoiceCreatePage from "@/pages/admin/circulation/InvoiceCreate";
import InvoiceDetailPage from "@/pages/admin/circulation/InvoiceDetail";
import InvoicesIndexPage from "@/pages/admin/circulation/InvoicesIndex";
import FeatureFlagsIndexPage from "@/pages/admin/flags/FeatureFlagsIndex";
import MenuBuilderPage from "@/pages/admin/menus/MenuBuilder";
import PageEditorPage from "@/pages/admin/pages/PageEditor";
import PagesIndexPage from "@/pages/admin/pages/PagesIndex";
import TagsIndexPage from "@/pages/admin/tags/TagsIndex";
import PlansIndexPage from "@/pages/admin/plans/PlansIndex";
import PlanCreatePage from "@/pages/admin/plans/PlanCreate";
import ArticleSnapshotsPage from "@/pages/admin/revenue/ArticleSnapshots";
import RevenueDashboardPage from "@/pages/admin/revenue/RevenueDashboard";
import RolesIndexPage from "@/pages/admin/roles/RolesIndex";
import SettingsIndexPage from "@/pages/admin/settings/SettingsIndex";
import TicketsIndexAdminPage from "@/pages/admin/tickets/TicketsIndex";
import TicketDetailAdminPage from "@/pages/admin/tickets/TicketDetailAdmin";
import UserDetailPage from "@/pages/admin/users/UserDetail";
import UsersIndexPage from "@/pages/admin/users/UsersIndex";
import PaywallRulesIndexPage from "@/pages/admin/plans/PaywallRulesIndex";
import InstitutionsIndexPage from "@/pages/admin/plans/InstitutionsIndex";
import DeletionRequestsIndexPage from "@/pages/admin/compliance/DeletionRequestsIndex";
import DataExportsIndexPage from "@/pages/admin/compliance/DataExportsIndex";
import ActivityLogIndexPage from "@/pages/admin/compliance/ActivityLogIndex";
import WebhooksIndexPage from "@/pages/admin/webhooks/WebhooksIndex";
import SocialAccountsIndexPage from "@/pages/admin/social/SocialAccountsIndex";
import SyndicationPartnersIndexPage from "@/pages/admin/syndication/SyndicationPartnersIndex";
import TipsIndexPage from "@/pages/admin/tips/TipsIndex";
import InstitutionsIndexPages from "@/pages/admin/institutions/InstitutionsIndex";
import AuditTrailPage from "@/pages/admin/audit/AuditTrail";

export function AdminRoutes() {
  return (
    <>
      <Route index element={<AdminDashboardPage />} />

      <Route path="settings" element={<SettingsIndexPage />} />
      <Route path="pages" element={<PagesIndexPage />} />
      <Route path="pages/new" element={<PageEditorPage />} />
      <Route path="pages/:id/edit" element={<PageEditorPage />} />
      <Route path="menus" element={<MenuBuilderPage />} />

      <Route path="categories" element={<CategoriesIndexPage />} />
      <Route path="categories/new" element={<CategoryCreatePage />} />
      <Route path="categories/:id/edit" element={<CategoryEditPage />} />

      <Route path="tags" element={<TagsIndexPage />} />

      <Route path="plans" element={<PlansIndexPage />} />
      <Route path="plans/new" element={<PlanCreatePage />} />
      <Route path="paywall-rules" element={<PaywallRulesIndexPage />} />
      <Route path="institutions" element={<InstitutionsIndexPage />} />

      <Route path="tickets" element={<TicketsIndexAdminPage />} />
      <Route path="tickets/:id" element={<TicketDetailAdminPage />} />

      <Route path="classified-categories" element={<ClassifiedCategoriesIndexPage />} />

      <Route path="ad-zones" element={<AdZonesIndexPage />} />
      <Route path="ad-campaigns" element={<AdCampaignsIndexPage />} />
      <Route path="ad-campaigns/new" element={<AdCampaignCreatePage />} />

      <Route path="revenue" element={<RevenueDashboardPage />} />
      <Route path="revenue/articles/:articleId/snapshots" element={<ArticleSnapshotsPage />} />

      <Route path="circulation" element={<ContractsIndexPage />} />
      <Route path="circulation/invoices" element={<InvoicesIndexPage />} />
      <Route path="circulation/invoices/new" element={<InvoiceCreatePage />} />
      <Route path="circulation/invoices/:id" element={<InvoiceDetailPage />} />

      <Route path="flags" element={<FeatureFlagsIndexPage />} />

      <Route path="users" element={<UsersIndexPage />} />
      <Route path="users/:id" element={<UserDetailPage />} />

      <Route path="roles" element={<RolesIndexPage />} />

      <Route path="deletion-requests" element={<DeletionRequestsIndexPage />} />
      <Route path="data-exports" element={<DataExportsIndexPage />} />
      <Route path="audit" element={<AuditTrailPage />} />
      <Route path="activity-logs" element={<ActivityLogIndexPage />} />
      <Route path="webhooks" element={<WebhooksIndexPage />} />
      <Route path="social-accounts" element={<SocialAccountsIndexPage />} />
      <Route path="syndication-partners" element={<SyndicationPartnersIndexPage />} />
      <Route path="tips" element={<TipsIndexPage />} />
      <Route path="institutionss" element={<InstitutionsIndexPages />} />
    </>
  );
}
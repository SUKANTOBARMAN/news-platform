import { Route } from "react-router-dom";

import NotificationsPage from "@/pages/user/Notifications";
import ArticleDetailPage from "@/pages/public/ArticleDetail";
import CategoryPage from "@/pages/public/CategoryPage";
import ClassifiedDetailPage from "@/pages/public/ClassifiedDetail";
import ClassifiedsListPage from "@/pages/public/ClassifiedsList";
import EventDetailPage from "@/pages/public/EventDetail";
import EventsListPage from "@/pages/public/EventsList";
import FactChecksListPage from "@/pages/public/FactChecksList";
import LiveEventDetailPage from "@/pages/public/LiveEventDetail";
import LiveEventsListPage from "@/pages/public/LiveEventsList";
import LoginPage from "@/pages/public/Login";
import PodcastDetailPage from "@/pages/public/PodcastDetail";
import PodcastsListPage from "@/pages/public/PodcastsList";
import RegisterPage from "@/pages/public/Register";
import ArticlePrintPage from "@/pages/editorial/ArticlePrint";
import CreateLiveEventPage from "@/pages/editorial/CreateLiveEvent";
import CreatePodcastPage from "@/pages/editorial/CreatePodcast";
import LiveEventControlPage from "@/pages/editorial/LiveEventControl";
import ManagePodcastPage from "@/pages/editorial/ManagePodcast";
import BookmarksPage from "@/pages/user/Bookmarks";
import CheckoutPage from "@/pages/user/Checkout";
import CreateClassifiedAdPage from "@/pages/user/CreateClassifiedAd";
import CreateEventPage from "@/pages/user/CreateEvent";
import ManageEventPage from "@/pages/user/ManageEvent";
import MyClassifiedAdsPage from "@/pages/user/MyClassifiedAds";
import ProfilePage from "@/pages/user/Profile";
import SubscriptionPlansPage from "@/pages/user/SubscriptionPlans";
import SupportTicketsPage from "@/pages/user/SupportTickets";
import TicketDetailPage from "@/pages/user/TicketDetail";
import CmsPageView from "@/pages/public/CmsPage";
import CreatePollPage from "@/pages/editorial/CreatePoll";
import FollowingPage from "@/pages/user/Following";
import SearchResultsPage from "@/pages/public/SearchResults";
import PuzzlesListPage from "@/pages/public/PuzzlesList";
import PuzzlePlayPage from "@/pages/public/PuzzlePlay";
import CreatePuzzlePage from "@/pages/editorial/CreatePuzzle";
import InstitutionalAccessPage from "@/pages/user/InstitutionalAccess";
import PrivacySettingsPage from "@/pages/user/PrivacySettings";
import WireSourcesIndexPage from "@/pages/editorial/wire/WireSourcesIndex";
import WireIngestionsQueuePage from "@/pages/editorial/wire/WireIngestionsQueue";
import SubmitTipPage from "@/pages/public/SubmitTip";
import TipStatusPage from "@/pages/public/TipStatus";
import ReviewQueuePage from "@/pages/editorial/ReviewQueue";
import CampusPage from "@/pages/public/CampusPage";
import InstitutionDetailPage from "@/pages/public/InstitutionDetail";
import ForgotPasswordPage from "@/pages/public/ForgotPassword";
import ResetPasswordPage from "@/pages/public/ResetPassword";
import VerifyEmailPage from "@/pages/public/VerifyEmail";
import SecurityPage from "@/pages/user/Security";


export function AppRoutes() {
  return (
    <>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/verify-email" element={<VerifyEmailPage />} />
      <Route path="/security" element={<SecurityPage />} />
      <Route path="/articles/:slug" element={<ArticleDetailPage />} />
      <Route path="/category/:slug" element={<CategoryPage />} />
      <Route path="/profile" element={<ProfilePage />} />
      <Route path="/subscribe" element={<SubscriptionPlansPage />} />
      <Route path="/checkout" element={<CheckoutPage />} />
      <Route path="/bookmarks" element={<BookmarksPage />} />
      <Route path="/notifications" element={<NotificationsPage />} />
      <Route path="/support" element={<SupportTicketsPage />} />
      <Route path="/support/:id" element={<TicketDetailPage />} />
      <Route path="/events" element={<EventsListPage />} />
      <Route path="/events/new" element={<CreateEventPage />} />
      <Route path="/events/:slug/manage" element={<ManageEventPage />} />
      <Route path="/events/:slug" element={<EventDetailPage />} />
      <Route path="/classifieds" element={<ClassifiedsListPage />} />
      <Route path="/classifieds/new" element={<CreateClassifiedAdPage />} />
      <Route path="/classifieds/my" element={<MyClassifiedAdsPage />} />
      <Route path="/classifieds/:id" element={<ClassifiedDetailPage />} />
      <Route path="/podcasts" element={<PodcastsListPage />} />
      <Route path="/podcasts/new" element={<CreatePodcastPage />} />
      <Route path="/podcasts/:slug/manage" element={<ManagePodcastPage />} />
      <Route path="/podcasts/:slug" element={<PodcastDetailPage />} />
      <Route path="/live" element={<LiveEventsListPage />} />
      <Route path="/live/new" element={<CreateLiveEventPage />} />
      <Route path="/live/:slug/control" element={<LiveEventControlPage />} />
      <Route path="/live/:slug" element={<LiveEventDetailPage />} />
      <Route path="/fact-checks" element={<FactChecksListPage />} />
      <Route path="/page/:slug" element={<CmsPageView />} />
      <Route path="/editorial/review-queue" element={<ReviewQueuePage />} />
      <Route path="/editorial/articles/:articleId/print" element={<ArticlePrintPage />} />
      <Route path="/editorial/articles/:articleId/poll" element={<CreatePollPage />} />
      <Route path="/following" element={<FollowingPage />} />
      <Route path="/search" element={<SearchResultsPage />} />
      <Route path="/puzzles" element={<PuzzlesListPage />} />
      <Route path="/puzzles/new" element={<CreatePuzzlePage />} />
      <Route path="/puzzles/:slug" element={<PuzzlePlayPage />} />
      <Route path="/institutional-access" element={<InstitutionalAccessPage />} />
      <Route path="/privacy" element={<PrivacySettingsPage />} />
      <Route path="/editorial/wire" element={<WireSourcesIndexPage />} />
      <Route path="/editorial/wire/ingestions" element={<WireIngestionsQueuePage />} />
      <Route path="/submit-tip" element={<SubmitTipPage />} />
      <Route path="/tip-status" element={<TipStatusPage />} />
      <Route path="/campus" element={<CampusPage />} />
      <Route path="/campus/:slug" element={<InstitutionDetailPage />} />
    </>
  );
}
import MyArticlesPage from "@/pages/editorial/MyArticles";
import AssignmentBoardPage from "@/pages/editorial/newsroom/AssignmentBoard";
import { Route } from "react-router-dom";

import ArticleWorkspacePage from "@/pages/editorial/ArticleWorkspace";
import EditorialDashboardPage from "@/pages/editorial/EditorialDashboard";
import CreateFactCheckPage from "@/pages/editorial/factchecks/CreateFactCheck";
import FactChecksIndexPage from "@/pages/editorial/factchecks/FactChecksIndex";
import MyMediaPage from "@/pages/editorial/MyMedia";
import DesksIndexPage from "@/pages/editorial/newsroom/DesksIndex";
import DeskDetailPage from "@/pages/editorial/newsroom/DeskDetail";
import CreatePitchPage from "@/pages/editorial/newsroom/CreatePitch";
import MyAssignmentsPage from "@/pages/editorial/newsroom/MyAssignments";
import PitchesIndexPage from "@/pages/editorial/newsroom/PitchesIndex";
import ReviewQueuePage from "@/pages/editorial/ReviewQueue";

export function JournalistRoutes() {
  return (
    <>
      <Route index element={<EditorialDashboardPage />} />
      <Route path="articles" element={<MyArticlesPage />} />
      <Route path="articles/new" element={<ArticleWorkspacePage />} />
      <Route path="articles/:id" element={<ArticleWorkspacePage />} />
      <Route path="media" element={<MyMediaPage />} />
      <Route path="review-queue" element={<ReviewQueuePage />} />
      <Route path="factchecks" element={<FactChecksIndexPage />} />
      <Route path="factchecks/new" element={<CreateFactCheckPage />} />
      <Route path="newsroom/desks" element={<DesksIndexPage />} />
      <Route path="newsroom/desks/:id" element={<DeskDetailPage />} />
      <Route path="newsroom/pitches" element={<PitchesIndexPage />} />
      <Route path="newsroom/pitches/new" element={<CreatePitchPage />} />
      <Route path="newsroom/assignments" element={<AssignmentBoardPage />} />
      <Route path="newsroom/my-assignments" element={<MyAssignmentsPage />} />
    </>
  );
}

/**
 * পডকাস্ট/লাইভ ম্যানেজমেন্ট রুট (/podcasts/new, /live/new ইত্যাদি) এখনো
 * public route tree-তেই থাকছে (routes/index.tsx-এ) কারণ সেগুলোর URL প্যাটার্ন
 * /podcasts/:slug -এর সাথে জড়িত -- শুধু sidebar লিংক এখান থেকে সেগুলোর
 * দিকে নির্দেশ করছে।
 */
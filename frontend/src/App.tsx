import { Route, Routes } from "react-router-dom";

import AuthWatcher from "@/components/common/AuthWatcher";
import AppLayout from "@/layouts/AppLayout";
import AdminLayout from "@/layouts/AdminLayout";
import HomePage from "@/pages/Home";
import NotFoundPage from "@/pages/NotFound";
import { AppRoutes } from "@/routes";
import { AdminRoutes } from "@/routes/adminRoutes";
import JournalistLayout from "@/layouts/JournalistLayout";
import { JournalistRoutes } from "@/routes/journalistRoutes";

function App() {
  return (
    <>
    <AuthWatcher />
    <Routes>
      <Route path="/admin" element={<AdminLayout />}>
        {AdminRoutes()}
      </Route>

      <Route path="/editorial" element={<JournalistLayout />}>
        {JournalistRoutes()}
      </Route>

      <Route element={<AppLayout />}>
        <Route path="/" element={<HomePage />} />
        {AppRoutes()}
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
    </>
  );
}

export default App;
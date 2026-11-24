import {Navigate, Route, Routes} from "react-router-dom";

// Layouts
import UserLayout from "./components/UserLayout";
import AdminLayout from "./components/AdminLayout";

// User pages
// import InboxPage from "./pages/InboxPage";
// import SentPage from "./pages/SentPage";
import LoginPage from "./pages/LoginPage.tsx";

// Admin pages
import DashboardPage from "./pages/admin/DashboardPage.tsx";
import UsersPage from "./pages/admin/users/UsersPage.tsx";
import MailboxesPage from "./pages/admin/mailboxes/MailboxesPage.tsx";
import DomainsPage from "./pages/admin/domains/DomainsPage.tsx";

import '@jannes64/ui/dist/styles/index.css'
import RequireAuth from "./components/RequireAuth";
import RequireRole from "./components/RequireRole.tsx";
import {Role} from "./models/user.model.ts";
import RegistrationPage from "./pages/RegistrationPage.tsx";
import MailboxFolderPage from "./pages/MailboxFolderPage.tsx";
import ViewMessagePage from "./pages/viewMessage/ViewMessagePage.tsx";
import SettingsPage from "./pages/settings/SettingsPage.tsx";
import AppLock from "./components/AppLock.tsx";

export default function App() {

  return (
    <AppLock>
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register/:token" element={<RegistrationPage />} />
      <Route element={<RequireAuth />}>
        <Route element={<RequireRole role={Role.USER} />}>
          <Route element={<UserLayout />}>
            <Route path="mail">
              <Route index element={<Navigate to="all" replace />} />
              <Route path="all" element={<MailboxFolderPage all />} />
              <Route path=":mailbox/starred" element={<MailboxFolderPage starred />} />
              <Route path=":mailbox/:folder" element={<MailboxFolderPage />} />
              <Route path=":mailbox/:folder/:messageid" element={<ViewMessagePage />} />
            </Route>

            <Route path="settings" element={<SettingsPage />} />
          </Route>
        </Route>
        <Route element={<RequireRole role={Role.ADMIN} />}>
          <Route element={<AdminLayout />}>
            <Route path="/admin" element={<DashboardPage />} />
            <Route path="/users" element={<UsersPage />} />
            <Route path="/mailboxes" element={<MailboxesPage />} />
            <Route path="/domains" element={<DomainsPage />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
    </AppLock>
  );
}

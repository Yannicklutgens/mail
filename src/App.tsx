import {Navigate, Route, Routes} from "react-router-dom";
import Layout from "./components/Layout";
import InboxPage from "./pages/InboxPage";
import SentPage from "./pages/SentPage";
import SettingsPage from "./pages/SettingsPage";
import LoginPage from "./pages/LoginPage.tsx";

import '@jannes64/ui/dist/styles/index.css'
import RequireAuth from "./components/RequireAuth";

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={
        <RequireAuth>
          <Layout />
        </RequireAuth>
      }>
        <Route path="/" element={<InboxPage />} />
        <Route path="/sent" element={<SentPage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

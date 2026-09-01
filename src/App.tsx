import { Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import InboxPage from "./pages/InboxPage";
import SentPage from "./pages/SentPage";
import SettingsPage from "./pages/SettingsPage";
import '@jannes64/ui/dist/styles/index.css'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<InboxPage />} />
        <Route path="/sent" element={<SentPage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>
    </Routes>
  );
}

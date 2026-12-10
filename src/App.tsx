import { CheckCircle2, MessagesSquare } from "lucide-react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AssistantPanel } from "./components/AssistantPanel";
import { Sidebar } from "./components/Sidebar";
import { cx } from "./components/ui";
import Configure from "./pages/Configure";
import Formulations from "./pages/Formulations";
import MarketWatch from "./pages/MarketWatch";
import Meetings from "./pages/Meetings";
import Monitoring from "./pages/Monitoring";
import PatentDetail from "./pages/PatentDetail";
import { Placeholder, SettingsPage } from "./pages/Placeholder";
import PreCheck from "./pages/PreCheck";
import { useStore } from "./store";

export default function App() {
  const { assistantOpen, setAssistantOpen, toasts } = useStore();
  const { pathname } = useLocation();
  const narrow = pathname.startsWith("/configure");

  return (
    <div className="flex h-full overflow-hidden">
      <Sidebar />
      <div className="flex min-w-0 flex-1 gap-3 py-2.5 pr-2.5">
        <main className={cx("min-w-0", narrow && assistantOpen ? "w-[432px] shrink-0" : "flex-1")}>
          <Routes>
            <Route path="/" element={<Navigate to="/monitoring" replace />} />
            <Route path="/configure" element={<Configure />} />
            <Route path="/monitoring" element={<Monitoring />} />
            <Route path="/monitoring/:id" element={<PatentDetail />} />
            <Route path="/formulations" element={<Formulations />} />
            <Route path="/meetings" element={<Meetings />} />
            <Route path="/market" element={<MarketWatch />} />
            <Route path="/precheck" element={<PreCheck />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Placeholder />} />
          </Routes>
        </main>
        {assistantOpen && (
          <div className={cx("min-w-0", narrow ? "flex-1" : "w-[350px] shrink-0 min-[1800px]:w-[430px]")}>
            <AssistantPanel wide={narrow} />
          </div>
        )}
      </div>
      {!assistantOpen && (
        <button
          onClick={() => setAssistantOpen(true)}
          className="fixed right-5 bottom-5 z-30 flex items-center gap-2 rounded-full bg-brand px-4 py-2.5 text-[14px] font-medium text-white shadow-lg hover:bg-brand-hover"
        >
          <MessagesSquare size={17} /> Assistant
        </button>
      )}
      <div className="pointer-events-none fixed bottom-5 left-1/2 z-[60] flex -translate-x-1/2 flex-col items-center gap-2">
        {toasts.map((t) => (
          <div key={t.id} className="fadein flex items-center gap-2 rounded-xl bg-[#1d1d22] px-4 py-2.5 text-[13.5px] text-white shadow-xl">
            <CheckCircle2 size={16} className="text-emerald-400" />
            {t.text}
          </div>
        ))}
      </div>
    </div>
  );
}

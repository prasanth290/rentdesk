import { useState } from "react";
import { Outlet } from "react-router-dom";
import { Sidebar } from "./Sidebar.js";
import { AccessBanner } from "./AccessBanner.js";

const COLLAPSED_KEY = "aeoncare.sidebarCollapsed";

export function AppShell() {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSED_KEY) === "1");

  const toggle = () =>
    setCollapsed((v) => {
      localStorage.setItem(COLLAPSED_KEY, v ? "0" : "1");
      return !v;
    });

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background">
      <Sidebar collapsed={collapsed} onToggleCollapsed={toggle} />
      <main className="flex min-w-0 flex-1 flex-col overflow-y-auto">
        <AccessBanner />
        <Outlet />
      </main>
    </div>
  );
}

import { useState } from "react";
import { Outlet } from "react-router-dom";
import { IconRail } from "./IconRail.js";
import { TopNavBar } from "./TopNavBar.js";

export function AppShell() {
  const [railCollapsed, setRailCollapsed] = useState(false);

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-background">
      <TopNavBar onToggleSidebar={() => setRailCollapsed((v) => !v)} />
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {!railCollapsed && <IconRail />}
        <main className="flex min-w-0 flex-1 flex-col overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

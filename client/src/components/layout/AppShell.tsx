import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import clsx from "clsx";
import { MobileTopBar, Sidebar } from "./Sidebar.js";
import { AccessBanner } from "./AccessBanner.js";

const COLLAPSED_KEY = "aeoncare.sidebarCollapsed";
const PHONE = "(max-width: 767px)";

/** True on phone-sized screens; follows rotation and window resizes. */
export function useIsPhone(): boolean {
  const [phone, setPhone] = useState(() => typeof window !== "undefined" && window.matchMedia(PHONE).matches);
  useEffect(() => {
    const mq = window.matchMedia(PHONE);
    const on = () => setPhone(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return phone;
}

export function AppShell() {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSED_KEY) === "1");
  const phone = useIsPhone();
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();

  // Going to another page closes the phone menu.
  useEffect(() => setMenuOpen(false), [pathname]);
  useEffect(() => {
    if (!phone) setMenuOpen(false);
  }, [phone]);

  const toggle = () =>
    setCollapsed((v) => {
      localStorage.setItem(COLLAPSED_KEY, v ? "0" : "1");
      return !v;
    });

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden bg-background">
      {phone ? (
        <>
          {menuOpen ? <div className="fixed inset-0 z-40 bg-black/40" onClick={() => setMenuOpen(false)} aria-hidden="true" /> : null}
          <div
            // invisible when closed also takes the menu out of keyboard focus
            className={clsx("fixed inset-y-0 left-0 z-50 transition-[transform,visibility] duration-200", menuOpen ? "visible translate-x-0" : "invisible -translate-x-full")}
          >
            <Sidebar collapsed={false} mobile onToggleCollapsed={() => setMenuOpen(false)} />
          </div>
        </>
      ) : (
        <Sidebar collapsed={collapsed} onToggleCollapsed={toggle} />
      )}
      <main className="flex min-w-0 flex-1 flex-col overflow-y-auto">
        {phone ? <MobileTopBar onMenu={() => setMenuOpen(true)} /> : null}
        <AccessBanner />
        <Outlet />
      </main>
    </div>
  );
}

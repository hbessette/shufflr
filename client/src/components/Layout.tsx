import "./Layout.css";
import { useState } from "react";
import { Outlet } from "react-router-dom";
import Header from "./Header.tsx";
import SideBarNav from "./SideBarNav.tsx";

/**
 * Main component represents the layout of the main page, including a sidebar
 * and the main content area.
 */
export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(() => window.innerWidth > 768);

  return (
    <div id="main" className={`main${sidebarOpen ? " sidebar-open" : ""}`}>
      <Header onToggleSidebar={() => setSidebarOpen((o) => !o)} />
      <SideBarNav onClose={() => setSidebarOpen(false)} />
      {sidebarOpen && <div className="sidebar-overlay" onClick={() => setSidebarOpen(false)} />}
      <div id="right_main" className="right_main">
        <Outlet />
      </div>
    </div>
  );
}

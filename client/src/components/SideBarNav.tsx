import "./SideBarNav.css";
import { NavLink, useLocation, type NavLinkRenderProps } from "react-router-dom";
import { Home, Gamepad2, Trophy, MessageSquare, Users } from "lucide-react";

interface SideBarNavProps {
  onClose: () => void;
}

/**
 * The SideBarNav component contains the primary naviagation menu. It
 * highlights the currently selected page and triggers navigation when the
 * menu items are clicked.
 */
export default function SideBarNav({ onClose }: SideBarNavProps) {
  const { pathname } = useLocation();

  const navClass = ({ isActive }: NavLinkRenderProps) =>
    `menu_button ${isActive ? "menu_selected" : ""}`;

  const handleNav = () => {
    if (window.innerWidth <= 768) onClose();
  };

  // communities: active for /community and any /community/* except /community/new
  const communitiesActive =
    pathname === "/community" ||
    (pathname.startsWith("/community/") && pathname !== "/community/new");

  return (
    <div className="sideBarNav">
      <NavLink to="/" className={navClass} onClick={handleNav}>
        <Home size={16} /> Home
      </NavLink>
      <NavLink to="/games" className={navClass} onClick={handleNav}>
        <Gamepad2 size={16} /> Games
      </NavLink>
      <NavLink to="/leaderboard" className={navClass} onClick={handleNav}>
        <Trophy size={16} /> Leaderboards
      </NavLink>
      <NavLink to="/forum" className={navClass} onClick={handleNav}>
        <MessageSquare size={16} /> Forum
      </NavLink>
      <NavLink
        to="/community"
        className={`menu_button ${communitiesActive ? "menu_selected" : ""}`}
        onClick={handleNav}
      >
        <Users size={16} /> Communities
      </NavLink>
    </div>
  );
}

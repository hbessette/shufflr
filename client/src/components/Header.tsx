import useLoginContext from "../hooks/useLoginContext.ts";
import "./Header.css";
import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Menu, UserCircle, LogOut, User } from "lucide-react";

interface HeaderProps {
  onToggleSidebar: () => void;
}

/**
 * Header component that renders the main title and a profile dropdown.
 */
export default function Header({ onToggleSidebar }: HeaderProps) {
  const { user, reset } = useLoginContext();
  const navigate = useNavigate();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div id="header" className="header">
      <button className="hamburger" onClick={onToggleSidebar} aria-label="Toggle menu">
        <Menu size={20} />
      </button>
      <div className="title">Shufflr</div>
      <div className="profile-menu" ref={dropdownRef}>
        <button
          className="profile-button"
          onClick={() => setDropdownOpen((o) => !o)}
          aria-label="Profile menu"
        >
          <UserCircle size={28} />
        </button>
        {dropdownOpen && (
          <div className="profile-dropdown">
            <div className="profile-dropdown-user">
              <UserCircle size={20} />
              {user.display}
            </div>
            <hr />
            <button
              className="profile-dropdown-item"
              onClick={() => {
                setDropdownOpen(false);
                navigate(`/profile/${user.username}`);
              }}
            >
              <User size={15} /> View Profile
            </button>
            <button
              className="profile-dropdown-item"
              onClick={() => {
                setDropdownOpen(false);
                reset();
                navigate("/login");
              }}
            >
              <LogOut size={15} /> Log Out
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

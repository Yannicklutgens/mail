import { useState } from "react";
import {NavLink, Outlet, useNavigate} from "react-router-dom";
import {
  AppShell,
  Sidebar,
  SidebarBackdrop,
  Brand,
  SidebarNav,
  Content,
  Page,
  MobileTopbar,
  MenuButton, SidebarUser,
} from "@jannes64/ui";
import {logout, useAuth} from "../services/authService.ts";

const NAV_ITEMS = [
  { to: "/admin", label: "Dashboard", end: true },
  { to: "/users", label: "Users" },
  { to: "/mailboxes", label: "Mailboxes" },
  { to: "/domains", label: "Domains" },
];

export default function AdminLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user } = useAuth()
  const navigate = useNavigate();

  async function handleLogout() {
    await logout()
    navigate("/login")
  }

  return (
    <AppShell>
      <MobileTopbar>
        <MenuButton onClick={() => setMenuOpen(true)} />
        <Brand>Mail</Brand>
      </MobileTopbar>

      <SidebarBackdrop open={menuOpen} onClick={() => setMenuOpen(false)} />

      <Sidebar open={menuOpen}>
        <Brand>Mail</Brand>
        <SidebarNav>
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => "nav-link" + (isActive ? " active" : "")}
              onClick={() => setMenuOpen(false)}
            >
              {item.label}
            </NavLink>
          ))}
        </SidebarNav>
        <SidebarUser>
          <span>{user?.username}</span>
          <button onClick={() => handleLogout()}>Log out</button>
        </SidebarUser>
      </Sidebar>
      <Content>
        <Page>
          <Outlet />
        </Page>
      </Content>
    </AppShell>
  );
}

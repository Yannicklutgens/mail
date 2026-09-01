import { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import {
  AppShell,
  Sidebar,
  SidebarBackdrop,
  Brand,
  SidebarNav,
  Content,
  Page,
  MobileTopbar,
  MenuButton,
} from "@jannes64/ui";

const NAV_ITEMS = [
  { to: "/", label: "Inbox", end: true },
  { to: "/sent", label: "Sent" },
  { to: "/settings", label: "Settings" },
];

export default function Layout() {
  const [menuOpen, setMenuOpen] = useState(false);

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
      </Sidebar>
      <Content>
        <Page>
          <Outlet />
        </Page>
      </Content>
    </AppShell>
  );
}

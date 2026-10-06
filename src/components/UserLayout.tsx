import {useEffect, useState} from "react";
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
import type {UserMailbox} from "../models/mailbox.model.ts";
import {getMailboxes} from "../services/mailboxUserService.ts";

const NAV_ITEMS = [
  { to: "/", label: "Inbox", end: true },
  { to: "/sent", label: "Sent" },
  { to: "/settings", label: "Settings" },
];

export default function UserLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [mailboxes, setMailboxes] = useState<UserMailbox[]>([])
  const { user } = useAuth()
  const navigate = useNavigate();

  async function handleLogout() {
    await logout()
    navigate("/login")
  }

  async function load() {
    const mailboxes = await getMailboxes()
    if(mailboxes) {
      setMailboxes(mailboxes)
    }
  }

  useEffect(() => {
    load()
  }, [])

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
          <select>
            {mailboxes.map(mailbox =>(
              <option>{mailbox.email}</option>
            ))}

            <option>All</option>

          </select>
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

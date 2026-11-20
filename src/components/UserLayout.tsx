import {useEffect, useMemo, useState} from "react";
import {NavLink, Outlet, useMatch, useNavigate} from "react-router-dom";
import {
  AppShell,
  Sidebar,
  SidebarBackdrop,
  Brand,
  SidebarNav,
  SidebarGroup,
  Content,
  Page,
  MobileTopbar,
  MenuButton,
  SidebarUser,
  Select,
  Badge, Button, Divider,
} from "@jannes64/ui";
import {logout, useAuth} from "../services/authService.ts";
import type {Folder} from "../models/mailbox.model.ts";
import {loadMailboxes, resetMailboxes, useUserMailboxes} from "../stores/UserMailbox.store.ts";
import {resetMessages} from "../stores/Messages.store.ts";
import {openCompose, resetCompose} from "../stores/Compose.store.ts";
import ComposePanel from "./compose/ComposePanel.tsx";

const FOLDER_ORDER = ["\\Inbox", "\\Drafts", "\\Sent", "\\Junk", "\\Trash", "\\Archive"];

function sortFolders(folders: Folder[]) {
  const rank = (f: Folder) => (f.specialUse ? FOLDER_ORDER.indexOf(f.specialUse) : -1);
  return [...folders].sort((a, b) => {
    const ra = rank(a), rb = rank(b);
    if (ra !== -1 || rb !== -1) return (ra === -1 ? 99 : ra) - (rb === -1 ? 99 : rb);
    return a.name.localeCompare(b.name);
  });
}

const navClass = ({isActive}: {isActive: boolean}) => "nav-link" + (isActive ? " active" : "");

export default function UserLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user } = useAuth()
  const navigate = useNavigate();

  const {status, mailboxes} = useUserMailboxes()

  const mailboxId = useMatch("/mail/:mailbox/*")?.params.mailbox ?? mailboxes[0]?.id

  async function handleLogout() {
    await logout()
    resetMailboxes()
    resetMessages()
    resetCompose()
    navigate("/login")
  }

  useEffect(() => {
    if(status === "loading") loadMailboxes()
  }, [status])

  const folders = useMemo(() => {
    if (!mailboxId || mailboxId === "all") return []
    const mailbox = mailboxes.find(m => m.id === mailboxId)
    return mailbox ? sortFolders(mailbox.folders) : []
  }, [mailboxes, mailboxId])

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
          <Button icon="pencil" iconType="outline" variant="primary" onClick={() => { openCompose(); setMenuOpen(false) }}>Compose</Button>
          <Divider orientation="horizontal"/>
          <NavLink to="/mail/all" className={navClass} onClick={() => setMenuOpen(false)}>
            All Inboxes
          </NavLink>
          <SidebarGroup
            header={
              <Select
                value={mailboxId ?? ""}
                onChange={e => navigate(`/mail/${e.target.value}/INBOX`)}
              >
                <option key={"all"} value={"all"} selected disabled={mailboxId !== "all"}>Select a mailbox</option>
                {mailboxes.map(mailbox => (
                  <option selected={mailboxId === mailbox.id} key={mailbox.id} value={mailbox.id}>{mailbox.email}</option>
                ))}

              </Select>
            }
          >
            {mailboxId && mailboxId !== "all" && folders.map(folder => (
              <NavLink
                key={folder.path}
                to={`/mail/${mailboxId}/${encodeURIComponent(folder.path)}`}
                className={navClass}
                onClick={() => setMenuOpen(false)}
              >
                {folder.name}
                {folder.unseen > 0 && <Badge dot={false}>{folder.unseen}</Badge>}
              </NavLink>
            ))}
          </SidebarGroup>

          <NavLink to="/settings" className={navClass} onClick={() => setMenuOpen(false)}>
            Settings
          </NavLink>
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
      <ComposePanel />
    </AppShell>
  );
}

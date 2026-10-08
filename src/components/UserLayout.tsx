import {useEffect, useState} from "react";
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
  Badge,
} from "@jannes64/ui";
import {logout, useAuth} from "../services/authService.ts";
import type {Folder, UserMailbox} from "../models/mailbox.model.ts";
import {getFolders, getMailboxes} from "../services/mailboxUserService.ts";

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
  const [mailboxes, setMailboxes] = useState<UserMailbox[]>([])
  const [folders, setFolders] = useState<Folder[]>([])
  const { user } = useAuth()
  const navigate = useNavigate();

  // the layout has no params of its own, so read the mailbox from the current URL
  const mailboxId = useMatch("/mail/:mailbox/*")?.params.mailbox ?? mailboxes[0]?.id

  async function handleLogout() {
    await logout()
    navigate("/login")
  }

  useEffect(() => {
    getMailboxes().then(mailboxes => {
      if(mailboxes) {
        setMailboxes(mailboxes)
      }
    })
  }, [])

  useEffect(() => {
    if(!mailboxId) return
    let cancelled = false
    if(mailboxId !== "all") {
      getFolders(mailboxId).then(folders => {
        if(!cancelled && folders) {
          setFolders(sortFolders(folders.filter(f => f.selectable)))
        }
      })
    }

    return () => { cancelled = true }
  }, [mailboxId])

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
    </AppShell>
  );
}

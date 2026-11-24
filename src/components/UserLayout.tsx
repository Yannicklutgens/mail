import {Fragment, useEffect, useMemo, useState, type MouseEvent} from "react";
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
  Badge, Button, Divider, Icon, useContextMenu,
} from "@jannes64/ui";
import "./UserLayout.css";
import {logout, useAuth} from "../services/authService.ts";
import {STARRED, type Folder} from "../models/mailbox.model.ts";
import {buildFolderTree, type FolderNode} from "../utils/folders.ts";
import {loadMailboxes, resetMailboxes, useUserMailboxes} from "../stores/UserMailbox.store.ts";
import {resetMessages} from "../stores/Messages.store.ts";
import {openCompose, resetCompose} from "../stores/Compose.store.ts";
import ComposePanel from "./compose/ComposePanel.tsx";
import FolderModal from "./FolderModal.tsx";
import WarningPopup from "./WarningPopup.tsx";
import {deleteFolder} from "../services/mailboxUserService.ts";
import {OFFLINE_LABEL, useOnline} from "../stores/Network.store.ts";

const COLLAPSED_KEY = "mail.collapsedFolders";

function loadCollapsed(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(COLLAPSED_KEY) ?? "[]"));
  } catch {
    return new Set();
  }
}

function saveCollapsed(collapsed: Set<string>) {
  try {
    localStorage.setItem(COLLAPSED_KEY, JSON.stringify([...collapsed]));
  } catch {
    // not saved, the folders just start expanded next time
  }
}

// mirrors the backend: INBOX, special folders and folders with subfolders can't be deleted
const PROTECTED_FOLDERS = ["\\Sent", "\\Drafts", "\\Trash", "\\Junk", "\\Archive", "\\All", "\\Flagged", "\\Important"];

function canDelete(node: FolderNode) {
  const {folder, children} = node;
  return folder.selectable && children.length === 0 && folder.path.toUpperCase() !== "INBOX" &&
    !(folder.specialUse && PROTECTED_FOLDERS.includes(folder.specialUse));
}

const navClass =({isActive}: {isActive: boolean}) => "nav-link" + (isActive ? " active" : "");

interface FolderItemProps {
  node: FolderNode;
  mailboxId: string;
  collapsed: Set<string>;
  onToggle: (key: string) => void;
  onNavigate: () => void;
  onFolderMenu: (e: MouseEvent<HTMLElement>, node: FolderNode) => void;
}

function FolderItem({node, mailboxId, collapsed, onToggle, onNavigate, onFolderMenu}: FolderItemProps) {
  const {folder, children} = node;
  const key = mailboxId + ":" + folder.path;
  const open = !collapsed.has(key);
  const chevron = <Icon name="chevron-forward" className={"folder-chevron" + (open ? " open" : "")} />;

  return (
    <>
      <div className="folder-row">
        {!folder.selectable ? (
          // e.g. [Gmail]: can't be opened itself, the whole row toggles
          <button type="button" className="nav-link folder-group" onClick={() => onToggle(key)} onContextMenu={e => onFolderMenu(e, node)}>
            <span className="folder-label">{children.length > 0 && chevron}{folder.name}</span>
          </button>
        ) : (
          <>
            {children.length > 0 && (
              <button type="button" className="folder-toggle" aria-label={open ? "Collapse" : "Expand"} onClick={() => onToggle(key)}>
                {chevron}
              </button>
            )}
            <NavLink
              to={`/mail/${mailboxId}/${encodeURIComponent(folder.path)}`}
              className={navClass}
              onClick={onNavigate}
              onContextMenu={e => onFolderMenu(e, node)}
            >
              {folder.name}
              {folder.unseen > 0 && <Badge dot={false}>{folder.unseen}</Badge>}
            </NavLink>
          </>
        )}
      </div>
      {open && children.length > 0 && (
        <div className="folder-children">
          {children.map(child => (
            <FolderItem key={child.folder.path} node={child} mailboxId={mailboxId} collapsed={collapsed} onToggle={onToggle} onNavigate={onNavigate} onFolderMenu={onFolderMenu} />
          ))}
        </div>
      )}
    </>
  );
}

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
    return mailbox ? buildFolderTree(mailbox.folders) : []
  }, [mailboxes, mailboxId])

  const needsStarred = !mailboxes.find(m => m.id === mailboxId)?.folders.some(f => f.specialUse === "\\Flagged")

  const [collapsed, setCollapsed] = useState(loadCollapsed)

  // folder management: right-click menu, new folder modal, delete confirmation
  const openFolder = useMatch("/mail/:mailbox/:folder/*")?.params.folder
  const [menuFolder, setMenuFolder] = useState<FolderNode | null>(null)
  const [folderModal, setFolderModal] = useState<{parent?: Folder} | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Folder | null>(null)
  const isGmail = !!mailboxes.find(m => m.id === mailboxId)?.folders.some(f => f.specialUse === "\\All")

  // Android app without a connection: mail can be read from the offline cache, nothing can be changed
  const online = useOnline()

  // "New folder" is always there, so the menu has items before the first right-click sets menuFolder.
  // Offline there's no menu at all.
  const { onContextMenu: openFolderMenu, menu: folderMenu } = useContextMenu(!online ? [] : [
    { label: "New folder", icon: "add", onSelect: () => setFolderModal({}) },
    ...(menuFolder?.folder.selectable ? [{ label: "New subfolder", icon: "folder", onSelect: () => setFolderModal({parent: menuFolder.folder}) }] : []),
    ...(menuFolder && canDelete(menuFolder) ? ["divider" as const, { label: "Delete folder", icon: "trash", danger: true, onSelect: () => setDeleteTarget(menuFolder.folder) }] : []),
  ])

  function onFolderMenu(e: MouseEvent<HTMLElement>, node: FolderNode) {
    setMenuFolder(node)
    openFolderMenu?.(e)
  }

  async function confirmDeleteFolder() {
    if (!deleteTarget || !mailboxId) return
    const result = await deleteFolder(mailboxId, deleteTarget.path)
    if (!result.ok) {
      alert(result.message ?? "Could not delete the folder")
      return
    }
    if (openFolder === deleteTarget.path) navigate(`/mail/${mailboxId}/INBOX`)
    loadMailboxes()
  }

  function toggleFolder(key: string) {
    setCollapsed(prev => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      saveCollapsed(next)
      return next
    })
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
          <Button icon="pencil" iconType="outline" variant="primary" disabled={!online} label={online ? undefined : OFFLINE_LABEL} onClick={() => { openCompose(); setMenuOpen(false) }}>Compose</Button>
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
            {mailboxId && mailboxId !== "all" && folders.map(node => (
              <Fragment key={node.folder.path}>
                <FolderItem
                  node={node}
                  mailboxId={mailboxId}
                  collapsed={collapsed}
                  onToggle={toggleFolder}
                  onNavigate={() => setMenuOpen(false)}
                  onFolderMenu={onFolderMenu}
                />
                {/* servers without a \Flagged folder (Gmail has one) get the in-app starred view, right below the inbox */}
                {needsStarred && node.folder.path.toUpperCase() === "INBOX" && (
                  <NavLink to={`/mail/${mailboxId}/${STARRED}`} className={navClass} onClick={() => setMenuOpen(false)}>
                    Starred
                  </NavLink>
                )}
              </Fragment>
            ))}
            {online && mailboxId && mailboxId !== "all" && folders.length > 0 && (
              <Button variant="link" icon="add" onClick={() => setFolderModal({})}>New folder</Button>
            )}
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
        {!online && (
          <div className="offline-bar" role="status">
            <Icon name="cloud-offline" type="outline" /> Offline – showing saved mail
          </div>
        )}
        <Page>
          <Outlet />
        </Page>
      </Content>
      <ComposePanel />
      {folderMenu}
      {folderModal && mailboxId && (
        <FolderModal
          mailbox={mailboxId}
          parent={folderModal.parent}
          onSave={() => loadMailboxes()}
          onClose={() => setFolderModal(null)}
        />
      )}
      {deleteTarget && (
        <WarningPopup
          onClose={() => setDeleteTarget(null)}
          next={confirmDeleteFolder}
          message={isGmail
            ? `Delete the label "${deleteTarget.name}"? The messages stay in All Mail.`
            : `Delete the folder "${deleteTarget.name}" and all messages in it? This can't be undone.`}
        />
      )}
    </AppShell>
  );
}

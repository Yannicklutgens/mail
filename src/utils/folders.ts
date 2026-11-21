import type {ContextMenuItem} from "@jannes64/ui";
import type {Folder} from "../models/mailbox.model.ts";

const FOLDER_ORDER = ["\\Inbox", "\\Drafts", "\\Sent", "\\Junk", "\\Trash", "\\Archive"];

// special folders first in a fixed order, then the rest alphabetically
export function sortFolders(folders: Folder[]) {
  const rank = (f: Folder) => (f.specialUse ? FOLDER_ORDER.indexOf(f.specialUse) : -1);
  return [...folders].sort((a, b) => {
    const ra = rank(a), rb = rank(b);
    if (ra !== -1 || rb !== -1) return (ra === -1 ? 99 : ra) - (rb === -1 ? 99 : rb);
    return a.name.localeCompare(b.name);
  });
}

export interface FolderNode {
  folder: Folder;
  children: FolderNode[];
}

// nest folders under their parent ([Gmail]/Drafts under [Gmail]), each level sorted
export function buildFolderTree(folders: Folder[]): FolderNode[] {
  const paths = new Set(folders.map(f => f.path));
  const childrenOf = (parent: string | undefined): FolderNode[] =>
    sortFolders(folders.filter(f => (f.parentPath && paths.has(f.parentPath) ? f.parentPath : undefined) === parent))
      .map(folder => ({folder, children: childrenOf(folder.path)}));
  return childrenOf(undefined);
}

// the folder tree as context menu items. A menu item is either an action or a submenu, so a folder
// with subfolders becomes a submenu that starts with the folder itself (when it can hold messages)
export function folderMenuItems(nodes: FolderNode[], currentPath: string | undefined, onPick: (path: string) => void): ContextMenuItem[] {
  const items: ContextMenuItem[] = [];
  for (const {folder, children} of nodes) {
    const self: ContextMenuItem = {label: folder.name, disabled: folder.path === currentPath, onSelect: () => onPick(folder.path)};
    const sub = folderMenuItems(children, currentPath, onPick);

    if (sub.length === 0) {
      // a folder that can't hold messages (e.g. an empty \Noselect parent) is no move target
      if (folder.selectable) items.push(self);
    } else {
      items.push({label: folder.name, items: folder.selectable ? [self, "divider", ...sub] : sub});
    }
  }
  return items;
}

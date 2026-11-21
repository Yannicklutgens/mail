export interface Folder {
  path: string,
  name: string,
  specialUse: string | undefined,
  parentPath: string,
  selectable: boolean,
  messages: number,
  unseen: number
}
export interface FolderStatus {
  path: string,
  messages: number,
  unseen: number
}

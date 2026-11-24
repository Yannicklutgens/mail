import type {User} from "./user.model.ts";
import type {UserMailbox} from "./mailbox.model.ts";
import type {Message, MessageDetail} from "./message.model.ts";

type AuthStatus = "loading" | "authenticated" | "unauthenticated";
export interface AuthState {
  user: User | null;
  status: AuthStatus
}

type UserMailboxStatus = "loading" | "loaded" | "error";

export interface UserMailboxState {
  mailboxes: UserMailbox[];
  status: UserMailboxStatus
}

export type LoadStatus = "loading" | "loaded" | "error"
export type FolderKey = `${string}/${string}`
export type MessageKey = `${string}/${string}/${number}`
// offline: served from the Android app's offline cache because the server couldn't be reached
export type FolderEntry = { messages: Message[]; status: LoadStatus; hasMore: boolean; loadingMore: boolean; offline?: boolean }
export type MessageEntry = { message: MessageDetail | null; status: LoadStatus; offline?: boolean }

export interface MessagesState {
  messages: Record<FolderKey, FolderEntry>;
  messageDetails: Record<MessageKey, MessageEntry>
}

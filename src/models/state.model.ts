import type {User} from "./user.model.ts";
import type {UserMailbox} from "./mailbox.model.ts";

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
import type {User} from "./user.model.ts";

type Status = "loading" | "authenticated" | "unauthenticated";
export interface State {
  user: User | null;
  status: Status
}
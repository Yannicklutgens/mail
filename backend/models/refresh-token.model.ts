import {UUID} from "node:crypto";

export interface RefreshToken {
  id: UUID;
  user_id: UUID;
  token_hash: string;
  expires_at: Date;
  revoked_at: Date | null;
  created_at: Date;
}


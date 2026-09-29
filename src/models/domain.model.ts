import type {UUID} from "./user.model"

export interface DomainRecord {
  id: UUID;
  domain: string;
}
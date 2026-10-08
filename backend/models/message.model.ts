import {MessageAddressObject} from "imapflow";
import {UUID} from "node:crypto";

export interface Message {
  uid: number,
  subject: string | undefined,
  from: MessageAddressObject | undefined,
  to: MessageAddressObject[],
  date: string | Date | undefined,
  seen: boolean,
  mailboxID: string
}
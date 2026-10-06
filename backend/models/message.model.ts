import {MessageAddressObject} from "imapflow";

export interface Message {
  uid: number,
  subject: string | undefined,
  from: MessageAddressObject | undefined,
  date: string | Date | undefined,
  seen: boolean,
}
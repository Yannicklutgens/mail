import {MessageAddressObject} from "imapflow";
import {UUID} from "node:crypto";

export interface Message {
  uid: number,
  subject: string | undefined,
  preview: string,
  from: MessageAddressObject | undefined,
  to: MessageAddressObject[],
  date: string | Date | undefined,
  seen: boolean,
  mailboxID: string
}

export interface MessageDetail extends Message {
  body: MessageBody,
  cc: MessageAddressObject[]
  attachments: AttachmentInfo[]
}

export interface MessageBody {
  text?: string;
  html: string | boolean;
}

export interface AttachmentInfo {
  filename?: string
  contentType: string
  size: number
}
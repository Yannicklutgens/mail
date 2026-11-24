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
  flagged: boolean,
  // only set where messages come from several folders (the starred view)
  folder?: string,
  mailboxID: string
}

export interface MessageDetail extends Message {
  body: MessageBody,
  cc: MessageAddressObject[]
  bcc: MessageAddressObject[]
  replyTo: MessageAddressObject[]
  messageId?: string
  inReplyTo?: string
  references?: string[]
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
export interface DraftContent {
  to?: string[]
  cc?: string[]
  bcc?: string[]
  subject?: string
  text?: string
  // threading headers of a reply
  inReplyTo?: string
  references?: string[]
}

export interface OutgoingMessage extends DraftContent {
  to: string[]
}

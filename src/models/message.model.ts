export interface Message {
  uid: number,
  subject: string | undefined,
  preview: string;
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

export interface MessageAddressObject {
  name?: string | undefined
  address?: string | undefined
}

export interface MessageBody {
  text?: string;
  html: string | boolean;
}

export interface AttachmentInfo {
  index: number
  filename?: string
  contentType: string
  size: number
}

// mirrors backend/models/message.model.ts: an uploaded file, or an attachment of a message
// (mailbox left out = the sending one, folder left out = its Drafts folder)
export type AttachmentRef = {upload: string} | {uid: number, index: number, folder?: string, mailbox?: string}

// mirrors backend/utils/messageActions.ts
export type MessageAction =
  | {action: "delete" | "read" | "unread" | "trash" | "star" | "unstar"; actionOptions?: {}}
  | {action: "move"; actionOptions: {to: string}}

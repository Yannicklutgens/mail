export interface Message {
  uid: number,
  subject: string | undefined,
  preview: string;
  from: MessageAddressObject | undefined,
  to: MessageAddressObject[],
  date: string | Date | undefined,
  seen: boolean,
  mailboxID: string
}

export interface MessageDetail extends Message {
  body: MessageBody,
  cc: MessageAddressObject[]
  bcc: MessageAddressObject[]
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
  filename?: string
  contentType: string
  size: number
}

// mirrors backend/utils/messageActions.ts
export type MessageAction =
  | {action: "delete" | "read" | "unread" | "trash"; actionOptions?: {}}
  | {action: "move"; actionOptions: {to: string}}

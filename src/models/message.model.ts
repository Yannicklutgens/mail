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

export interface MessageAddressObject {
  name?: string | undefined
  address?: string | undefined
}
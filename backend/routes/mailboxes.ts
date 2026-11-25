import express, {Router, Request, Response} from "express";
import {requireAuth} from "../middleware/requireAuth";
import {requireRole} from "../middleware/requireRole";
import {Role} from "../models/user.model";
import {isValidAddress, messageFilterRules, optional, toMessageFilter, validateRequest} from "../utils/validation";
import {validateAction} from "../utils/messageActions";
import {
  bulkUpdateMessages,
  createFolder,
  deleteFolder,
  deleteDraft,
  getAllMessages,
  getFolders,
  getFolderStatus,
  getMailboxes,
  getStarredMessages,
  getMessages,
  loginMailbox,
  logoutMailbox,
  saveDraft,
  sendMessage,
  updateMailboxSettings,
} from "../services/mailboxUserService";
import {MailServerConfig, UserMailbox} from "../models/mailbox.model";
import {AttachmentRef} from "../models/message.model";
import {findServerConfig} from "../services/mailAutoconfigService";
import {isUUID} from "../utils/uuid";
import {MessagesHandler} from "./messages";
import {MAX_UPLOAD_SIZE, storeUpload} from "../services/attachmentStore";

export const MailboxesRouter = Router();

MailboxesRouter.use(requireAuth, requireRole(Role.USER))

MailboxesRouter.use("/:mailboxid/:folder/messages/", MessagesHandler);

interface LoginInput { email: string, password: string, server?: MailServerConfig }

MailboxesRouter.post("/login", async (req: Request, res: Response) => {

  // "email" only allows addresses we'd create ourselves, external providers need the looser check
  const {data, error} = validateRequest<LoginInput>({
    email: (v: any) => typeof v === "string" && isValidAddress(v.trim()),
    password: "password",
    server: optional(isServerConfig)
  }, req.body);
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});

  if(await loginMailbox(data.email.trim().toLowerCase(), data.password, res.locals.user.id, data.server)) {
    return res.status(200).json({message: "Login success"})
  } else {
    return res.status(500).json({message: "Failed to login"})
  }
})

MailboxesRouter.post("/logout", async (req: Request, res: Response) => {
  const {data, error} = validateRequest({email: "email"}, req.body);
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});

  if(await logoutMailbox(data.email, res.locals.user.id)) {
    return res.status(200).json({message: "Logout success"})
  } else {
    return res.status(500).json({message: "Failed to logout"})
  }
})

// A file for the compose window, the body is the file itself. Sent as application/octet-stream with the
// real type in ?type=, so express.json doesn't pick up .json files.
// Returns an id that send/drafts take as {upload: id}.
MailboxesRouter.post("/attachments", express.raw({type: "application/octet-stream", limit: MAX_UPLOAD_SIZE}), async (req: Request, res: Response) => {
  const {data, error} = validateRequest<{filename: string, type?: string}>({
    filename: (v: any) => typeof v === "string" && v.trim().length > 0 && v.length <= 255 && !/[\x00-\x1f\x7f]/.test(v),
    type: optional((v: any) => typeof v === "string" && /^[\w.+-]+\/[\w.+-]+$/.test(v) && v.length <= 127)
  }, req.query);
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});
  if(!Buffer.isBuffer(req.body)) return res.status(400).json({message: "Invalid body"});

  const id = storeUpload(res.locals.user.id, data.filename.trim(), data.type ?? "application/octet-stream", req.body)
  if(id) {
    return res.status(200).json({id})
  } else {
    return res.status(413).json({message: "Too many attachments uploaded"})
  }
})

// IMAP/SMTP settings for an address, so the add mailbox form can fill them in.
// Has to stay above "/:mailboxid", which would otherwise catch it.
MailboxesRouter.get("/autoconfig", async (req: Request, res: Response) => {
  const {data, error} = validateRequest<{email: string}>({
    email: (v: any) => typeof v === "string" && isValidAddress(v.trim())
  }, req.query);
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});

  const config = await findServerConfig(data.email.trim())
  if(config) {
    return res.status(200).json(config)
  } else {
    return res.status(404).json({message: "No settings found"})
  }
})

MailboxesRouter.get("/all", async (req: Request, res: Response) => {
  const {data, error} = validateRequest({offset: "uint", limit: "number", ...messageFilterRules}, req.query);
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});

  const messages = await getAllMessages(res.locals.user.id, data.offset, data.limit, toMessageFilter(data))
  if(!messages) {
    return res.status(500).json({message: "Internal server error"})
  } else {
    return res.status(200).json(messages)
  }
})

// starred messages from all folders, for servers without a \Flagged folder of their own
MailboxesRouter.get("/:mailboxid/starred", async (req: Request, res: Response) => {
  const {data, error} = validateRequest({mailboxid: "uuid", offset: "uint", limit: "number", ...messageFilterRules}, {...req.params, ...req.query});
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});

  const messages = await getStarredMessages(res.locals.user.id, data.mailboxid, data.offset, data.limit, toMessageFilter(data))
  if(!messages) {
    return res.status(500).json({message: "Internal server error"})
  } else {
    return res.status(200).json(messages)
  }
})

interface CreateFolderInput { mailboxid: string, name: string, parent?: string }

MailboxesRouter.post("/:mailboxid/folders", async (req: Request, res: Response) => {
  const {data, error} = validateRequest<CreateFolderInput>({
    mailboxid: "uuid",
    name: (v: any) => typeof v === "string" && v.trim().length > 0 && v.trim().length <= 100,
    parent: optional("string")
  }, {...req.params, ...req.body});
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});

  const result = await createFolder(res.locals.user.id, data.mailboxid, data.name.trim(), data.parent)
  if(result === true) {
    return res.status(200).json({message: "Folder created"})
  } else if(result === "exists") {
    return res.status(409).json({message: "Folder already exists"})
  } else if(result === "invalid") {
    return res.status(400).json({message: "This folder name or location isn't allowed"})
  } else {
    return res.status(500).json({message: "Failed to create folder"})
  }
})

MailboxesRouter.delete("/:mailboxid/folders/:folder", async (req: Request, res: Response) => {
  const {data, error} = validateRequest<{mailboxid: string, folder: string}>({mailboxid: "uuid", folder: "string"}, req.params);
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});

  const result = await deleteFolder(res.locals.user.id, data.mailboxid, data.folder)
  if(result === true) {
    return res.status(200).json({message: "Folder deleted"})
  } else if(result === "protected") {
    return res.status(409).json({message: "This folder can't be deleted"})
  } else if(result === "has-children") {
    return res.status(409).json({message: "Delete the subfolders first"})
  } else if(result === "missing") {
    return res.status(404).json({message: "Folder not found"})
  } else {
    return res.status(500).json({message: "Failed to delete folder"})
  }
})

// message counts per folder, separate from GET / because servers without LIST-STATUS (Gmail) are slow at it
MailboxesRouter.get("/:mailboxid/status", async (req: Request, res: Response) => {
  const {data, error} = validateRequest({mailboxid: "uuid"}, req.params);
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});

  const status = await getFolderStatus(res.locals.user.id, data.mailboxid)

  if(!status) {
    return res.status(500).json({message: "Internal server error"})
  } else {
    return res.status(200).json(status)
  }
})

MailboxesRouter.get("/", async (req: Request, res: Response) => {
  const mailboxes = await getMailboxes(res.locals.user.id)

  if(!mailboxes) {
    return res.status(500).json({message: "Internal server error"})
  } else {
    const userMailboxes: UserMailbox[] = await Promise.all(
      mailboxes.map(async mailbox => ({
        email: mailbox.email,
        id: mailbox.id,
        server: mailbox.imap_host ?? undefined,
        username: mailbox.username ?? undefined,
        signature: mailbox.signature ?? undefined,
        folders: await getFolders(res.locals.user.id, mailbox.id) || []
      }))
    )

    return res.status(200).json(userMailboxes)
  }
})

interface MailboxSettingsInput { mailboxid: string, username?: string | null, signature?: string | null }

// display name and signature; an empty value (or null) clears it
MailboxesRouter.patch("/:mailboxid", async (req: Request, res: Response) => {
  const {data, error} = validateRequest<MailboxSettingsInput>({
    mailboxid: "uuid",
    username: optional((v: any) => v === null || (typeof v === "string" && v.length <= 255 && !/[\x00-\x1f\x7f]/.test(v))),
    signature: optional((v: any) => v === null || (typeof v === "string" && v.length <= 10000)),
  }, {...req.body, ...req.params});
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});

  const clean = (v: string | null | undefined) => v === undefined ? undefined : v?.trim() || null
  const result = await updateMailboxSettings(res.locals.user.id, data.mailboxid, {
    username: clean(data.username),
    // only trailing whitespace: leading blank lines or indentation can be on purpose
    signature: data.signature === undefined ? undefined : data.signature?.replace(/\s+$/, "") || null,
  })
  if(result === null) return res.status(500).json({message: "Internal server error"})
  if(!result) return res.status(404).json({message: "Mailbox not found"})
  return res.status(200).json({message: "Mailbox updated"})
})

interface BatchInput { folder: string, messages: {mailbox: string, ids: number[]}[] }

MailboxesRouter.post("/messages/batch", async (req: Request, res: Response) => {
  const {data, error} = validateRequest<BatchInput>({
    folder: "string",
    messages: isMessageGroups
  }, req.body);
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});
  const {data: action, error: actionError} = validateAction(req.body);
  if(actionError !== undefined) return res.status(400).json({message: `Invalid ${actionError}`});

  if(await bulkUpdateMessages(res.locals.user.id, data.folder, data.messages, action)) {
    return res.status(200).json()
  } else {
    return res.status(500).json({message: "Internal server error"})
  }

})

interface SendInput { mailboxid: string, to: string[], cc?: string[], bcc?: string[], subject?: string, text?: string, draftUid?: number, inReplyTo?: string, references?: string[], attachments?: AttachmentRef[] }

MailboxesRouter.post("/:mailboxid/send", async (req: Request, res: Response) => {
  const {data, error} = validateRequest<SendInput>({
    mailboxid: "uuid",
    to: v => isRecipientList(v, 1),
    cc: optional(v => isRecipientList(v, 0)),
    bcc: optional(v => isRecipientList(v, 0)),
    subject: optional("text"),
    text: optional("text"),
    draftUid: optional("number"),
    inReplyTo: optional(isMessageId),
    references: optional(isMessageIdList),
    attachments: optional(isAttachmentRefList)
  }, {...req.params, ...req.body});
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});

  const {mailboxid, draftUid, ...message} = data
  if(await sendMessage(res.locals.user.id, mailboxid, message, draftUid)) {
    return res.status(200).json({message: "Message sent"})
  } else {
    return res.status(500).json({message: "Failed to send message"})
  }
})

interface DraftInput { mailboxid: string, to?: string[], cc?: string[], bcc?: string[], subject?: string, text?: string, draftUid?: number, inReplyTo?: string, references?: string[], attachments?: AttachmentRef[] }

MailboxesRouter.post("/:mailboxid/drafts", async (req: Request, res: Response) => {
  const {data, error} = validateRequest<DraftInput>({
    mailboxid: "uuid",
    to: optional(isDraftRecipientList),
    cc: optional(isDraftRecipientList),
    bcc: optional(isDraftRecipientList),
    subject: optional("text"),
    text: optional("text"),
    draftUid: optional("number"),
    inReplyTo: optional(isMessageId),
    references: optional(isMessageIdList),
    attachments: optional(isAttachmentRefList)
  }, {...req.params, ...req.body});
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});

  const {mailboxid, draftUid, ...draft} = data
  const uid = await saveDraft(res.locals.user.id, mailboxid, draft, draftUid)
  if(uid) {
    return res.status(200).json({uid})
  } else {
    return res.status(500).json({message: "Failed to save draft"})
  }
})

MailboxesRouter.delete("/:mailboxid/drafts/:uid", async (req: Request, res: Response) => {
  const {data, error} = validateRequest<{mailboxid: string, uid: number}>({mailboxid: "uuid", uid: "number"}, req.params);
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});

  if(await deleteDraft(res.locals.user.id, data.mailboxid, data.uid)) {
    return res.status(200).json({message: "Draft deleted"})
  } else {
    return res.status(500).json({message: "Failed to delete draft"})
  }
})

function isEndpoint(v: any): boolean {
  return typeof v === "object" && v !== null &&
  typeof v.host === "string" && /^[a-z0-9.-]{1,253}$/i.test(v.host) &&
  Number.isInteger(v.port) && v.port > 0 && v.port <= 65535 &&
  typeof v.secure === "boolean"
}

function isServerConfig(v: any): boolean {
  return typeof v === "object" && v !== null &&
  (v.username === undefined || (typeof v.username === "string" && v.username.length > 0 && v.username.length <= 255)) &&
  isEndpoint(v.imap) && isEndpoint(v.smtp)
}

// min 1 for "to"; cc/bcc may be sent as an empty list
function isRecipientList(v: any, min: number): boolean {
  return Array.isArray(v) && v.length >= min && v.length <= 50 && v.every(a => typeof a === "string" && isValidAddress(a.trim()))
}

// drafts can hold half-typed addresses, so only check the shape
function isDraftRecipientList(v: any): boolean {
  return Array.isArray(v) && v.length <= 50 && v.every(a => typeof a === "string" && a.length > 0 && a.length <= 320)
}

// "<id@host>", no whitespace so it can't break out of the header
function isMessageId(v: any): boolean {
  return typeof v === "string" && v.length <= 998 && /^<[^<>\s]+>$/.test(v)
}

function isMessageIdList(v: any): boolean {
  return Array.isArray(v) && v.length <= 100 && v.every(isMessageId)
}

function isMessageGroups(v: any): boolean {
  return Array.isArray(v) && v.length > 0 && v.length <= 100 && v.every(m =>
  typeof m === "object" && m !== null &&
  typeof m.mailbox === "string" && isUUID(m.mailbox) &&
  Array.isArray(m.ids) && m.ids.length > 0 &&
  m.ids.every((n: any) => Number.isInteger(n) && n > 0)
  )
}
function isAttachmentRefList(v: any): boolean {
  return Array.isArray(v) && v.length <= 20 && v.every(r => typeof r === "object" && r !== null && (
    (Object.keys(r).length === 1 && typeof r.upload === "string" && isUUID(r.upload)) ||
    (Number.isInteger(r.uid) && r.uid > 0 && Number.isInteger(r.index) && r.index >= 0 &&
      (r.folder === undefined || (typeof r.folder === "string" && r.folder.length > 0 && r.folder.length <= 1000)) &&
      (r.mailbox === undefined || (typeof r.mailbox === "string" && isUUID(r.mailbox))))
  ))
}

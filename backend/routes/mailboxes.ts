import {Router, Request, Response} from "express";
import {requireAuth} from "../middleware/requireAuth";
import {requireRole} from "../middleware/requireRole";
import {Role} from "../models/user.model";
import {isValidAddress, optional, validateRequest} from "../utils/validation";
import {validateAction} from "../utils/messageActions";
import {
  bulkUpdateMessages,
  deleteDraft,
  getAllMessages,
  getFolders,
  getMailboxes,
  getMessages,
  loginMailbox,
  logoutMailbox,
  saveDraft,
  sendMessage,
} from "../services/mailboxUserService";
import {UserMailbox} from "../models/mailbox.model";
import {isUUID} from "../utils/uuid";
import {MessagesHandler} from "./messages";

export const MailboxesRouter = Router();

MailboxesRouter.use(requireAuth, requireRole(Role.USER))

MailboxesRouter.use("/:mailboxid/:folder/messages/", MessagesHandler);

MailboxesRouter.post("/login", async (req: Request, res: Response) => {

  const {data, error} = validateRequest({email: "email", password: "password"}, req.body);
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});

  if(await loginMailbox(data.email, data.password, res.locals.user.id)) {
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

MailboxesRouter.get("/:mailboxid", async (req: Request, res: Response) => {
  if(req.params.mailboxid === "all") {
    const {data, error} = validateRequest({offset: "uint", limit: "number"}, req.query);
    if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});

    const messages = await getAllMessages(res.locals.user.id, data.offset, data.limit)
    if(!messages) {
      return res.status(500).json({message: "Internal server error"})
    } else {
      return res.status(200).json(messages)
    }
  }

  const {data, error} = validateRequest({mailboxid: "uuid"}, req.params);
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});

  const folders = await getFolders(res.locals.user.id, data.mailboxid)

  if(!folders) {
    return res.status(500).json({message: "Internal server error"})
  } else {
    return res.status(200).json(folders)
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
        folders: await getFolders(res.locals.user.id, mailbox.id) || []
      }))
    )

    return res.status(200).json(userMailboxes)
  }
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

interface SendInput { mailboxid: string, to: string[], cc?: string[], bcc?: string[], subject?: string, text?: string, draftUid?: number }

MailboxesRouter.post("/:mailboxid/send", async (req: Request, res: Response) => {
  const {data, error} = validateRequest<SendInput>({
    mailboxid: "uuid",
    to: v => isRecipientList(v, 1),
    cc: optional(v => isRecipientList(v, 0)),
    bcc: optional(v => isRecipientList(v, 0)),
    subject: optional("text"),
    text: optional("text"),
    draftUid: optional("number")
  }, {...req.params, ...req.body});
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});

  const {mailboxid, draftUid, ...message} = data
  if(await sendMessage(res.locals.user.id, mailboxid, message, draftUid)) {
    return res.status(200).json({message: "Message sent"})
  } else {
    return res.status(500).json({message: "Failed to send message"})
  }
})

interface DraftInput { mailboxid: string, to?: string[], cc?: string[], bcc?: string[], subject?: string, text?: string, draftUid?: number }

MailboxesRouter.post("/:mailboxid/drafts", async (req: Request, res: Response) => {
  const {data, error} = validateRequest<DraftInput>({
    mailboxid: "uuid",
    to: optional(isDraftRecipientList),
    cc: optional(isDraftRecipientList),
    bcc: optional(isDraftRecipientList),
    subject: optional("text"),
    text: optional("text"),
    draftUid: optional("number")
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

// min 1 for "to"; cc/bcc may be sent as an empty list
function isRecipientList(v: any, min: number): boolean {
  return Array.isArray(v) && v.length >= min && v.length <= 50 && v.every(a => typeof a === "string" && isValidAddress(a.trim()))
}

// drafts can hold half-typed addresses, so only check the shape
function isDraftRecipientList(v: any): boolean {
  return Array.isArray(v) && v.length <= 50 && v.every(a => typeof a === "string" && a.length > 0 && a.length <= 320)
}

function isMessageGroups(v: any): boolean {
  return Array.isArray(v) && v.length > 0 && v.length <= 100 && v.every(m =>
  typeof m === "object" && m !== null &&
  typeof m.mailbox === "string" && isUUID(m.mailbox) &&
  Array.isArray(m.ids) && m.ids.length > 0 &&
  m.ids.every((n: any) => Number.isInteger(n) && n > 0)
  )
}
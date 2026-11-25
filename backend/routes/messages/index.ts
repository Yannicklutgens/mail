import {Request, Response, Router} from "express";
import {
  getAttachment,
  getMessage, getMessages,
  updateMessage
} from "../../services/mailboxUserService";
import {messageFilterRules, toMessageFilter, validateRequest} from "../../utils/validation";
import {validateAction} from "../../utils/messageActions";

export const MessagesHandler = Router({mergeParams: true});

// /:mailboxid/:folder/messages/

MessagesHandler.get("/", async (req: Request, res: Response) => {
  const {data, error} = validateRequest({mailboxid: "uuid", folder: "string", offset: "uint", limit: "number", ...messageFilterRules}, {...req.params, ...req.query});
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});

  const messages = await getMessages(data.mailboxid, res.locals.user.id, data.folder, data.offset, data.limit, toMessageFilter(data))

  if(messages !== null) {
    return res.status(200).json(messages)

  } else {
    return res.status(500).json({message: "Internal server error"})
  }
})

interface FolderInput { mailboxid: string; folder: string }

interface MessageInput extends FolderInput { message: number }
MessagesHandler.get("/:message", async (req: Request, res: Response) => {
  const {data, error} = validateRequest<MessageInput>({mailboxid: "uuid", folder: "string", message: "number"}, req.params);
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});

  const messageDetail = await getMessage(res.locals.user.id, data.mailboxid, data.folder, data.message)
  // ?peek=1: fetch without marking it read, used by the app to save recent mail for offline reading
  if(req.query.peek !== "1") {
    await updateMessage(res.locals.user.id, data.mailboxid, data.folder, data.message, {action: "read", actionOptions: {}})
  }

  if(messageDetail !== null) {
    return res.status(200).json(messageDetail)

  } else {
    return res.status(500).json({message: "Internal server error"})
  }
})

interface AttachmentInput extends MessageInput { index: number }
MessagesHandler.get("/:message/attachments/:index", async (req: Request, res: Response) => {
  const {data, error} = validateRequest<AttachmentInput>({mailboxid: "uuid", folder: "string", message: "number", index: "uint"}, req.params);
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});

  const attachment = await getAttachment(res.locals.user.id, data.mailboxid, data.folder, data.message, data.index)
  if(attachment === undefined) return res.status(404).json({message: "Attachment not found"})
  if(attachment === null) return res.status(500).json({message: "Internal server error"})

  // attachments are whatever the sender put in, never let the browser run one (e.g. html) as part of the app
  res.set("X-Content-Type-Options", "nosniff")
  res.set("Content-Security-Policy", "sandbox")
  res.attachment(attachment.filename)
  res.type(attachment.contentType)
  return res.status(200).send(attachment.content)
})

MessagesHandler.delete("/:message", async (req: Request, res: Response) => {
  const {data, error} = validateRequest<MessageInput>({mailboxid: "uuid", folder: "string", message: "number"}, req.params);
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});

  const messageDetail = await getMessage(res.locals.user.id, data.mailboxid, data.folder, data.message)

  if(messageDetail !== null) {
    await updateMessage(res.locals.user.id, data.mailboxid, data.folder, data.message, {action: "delete", actionOptions: {}})
    return res.status(200).json({message: "Message deleted"})

  } else {
    return res.status(500).json({message: "Internal server error"})
  }
})


MessagesHandler.put("/:message", async (req: Request, res: Response) => {
  const {data, error} = validateRequest<MessageInput>({mailboxid: "uuid", folder: "string", message: "number"}, req.params);
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});
  // delete has its own route
  const {data: action, error: actionError} = validateAction(req.body, ["read", "unread", "star", "unstar", "trash", "move"]);
  if(actionError !== undefined) return res.status(400).json({message: `Invalid ${actionError}`});

  const messageDetail = await getMessage(res.locals.user.id, data.mailboxid, data.folder, data.message)

  if(messageDetail !== null) {
    if(await updateMessage(res.locals.user.id, data.mailboxid, data.folder, data.message, action)) {
      return res.status(200).send()
    } else {
      return res.status(500).json({message: "Internal server error"})
    }
  } else {
    return res.status(500).json({message: "Internal server error"})
  }
})


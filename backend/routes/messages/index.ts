import {Request, Response, Router} from "express";
import {
  getMessage, getMessages, getPreviews,
  updateMessage
} from "../../services/mailboxUserService";
import {validateRequest} from "../../utils/validation";
import {validateAction} from "../../utils/messageActions";

export const MessagesHandler = Router({mergeParams: true});

// /:mailboxid/:folder/messages/

MessagesHandler.get("/", async (req: Request, res: Response) => {
  const {data, error} = validateRequest({mailboxid: "uuid", folder: "string", offset: "uint", limit: "number"}, {...req.params, ...req.query});
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});

  const messages = await getMessages(data.mailboxid, res.locals.user.id, data.folder, data.offset, data.limit)

  if(messages !== null) {
    return res.status(200).json(messages)

  } else {
    return res.status(500).json({message: "Internal server error"})
  }
})

interface FolderInput { mailboxid: string; folder: string }

// previews for a page of messages, the list itself leaves them out because they need the message body.
// Above "/:message" so it can't be taken for a message id.
interface PreviewsInput extends FolderInput { uids: number[] }
MessagesHandler.post("/previews", async (req: Request, res: Response) => {
  const {data, error} = validateRequest<PreviewsInput>({
    mailboxid: "uuid",
    folder: "string",
    uids: (v: any) => Array.isArray(v) && v.length > 0 && v.length <= 100 && v.every(n => Number.isInteger(n) && n > 0)
  }, {...req.params, ...req.body});
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});

  const previews = await getPreviews(res.locals.user.id, data.mailboxid, data.folder, data.uids)
  if(previews !== null) {
    return res.status(200).json(previews)
  } else {
    return res.status(500).json({message: "Internal server error"})
  }
})

interface MessageInput extends FolderInput { message: number }
MessagesHandler.get("/:message", async (req: Request, res: Response) => {
  const {data, error} = validateRequest<MessageInput>({mailboxid: "uuid", folder: "string", message: "number"}, req.params);
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});

  const messageDetail = await getMessage(res.locals.user.id, data.mailboxid, data.folder, data.message)
  await updateMessage(res.locals.user.id, data.mailboxid, data.folder, data.message, {action: "read", actionOptions: {}})

  if(messageDetail !== null) {
    return res.status(200).json(messageDetail)

  } else {
    return res.status(500).json({message: "Internal server error"})
  }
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


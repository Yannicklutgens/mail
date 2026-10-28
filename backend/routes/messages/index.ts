import {Request, Response, Router} from "express";
import {
  getMessage, getMessages,
  updateMessage
} from "../../services/mailboxUserService";
import {validateRequest} from "../../utils/validation";

export const MessagesHandler = Router({mergeParams: true});

// /:mailboxid/:folder/messages/

MessagesHandler.get("/", async (req: Request, res: Response) => {
  const {data, error} = validateRequest({mailboxid: "uuid", folder: "string"}, req.params);
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});

  const messages = await getMessages(data.mailboxid, res.locals.user.id, data.folder)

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
  await updateMessage(res.locals.user.id, data.mailboxid, data.folder, data.message, "read")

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
    await updateMessage(res.locals.user.id, data.mailboxid, data.folder, data.message, "delete")
    return res.status(200).json({message: "Message deleted"})

  } else {
    return res.status(500).json({message: "Internal server error"})
  }
})


interface UpdateMessageInput extends MessageInput { action: string }
MessagesHandler.put("/:message", async (req: Request, res: Response) => {
  const {data, error} = validateRequest<UpdateMessageInput>({mailboxid: "uuid", folder: "string", message: "number", action: "string"}, {...req.params, ...req.body});
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});

  const messageDetail = await getMessage(res.locals.user.id, data.mailboxid, data.folder, data.message)

  if(messageDetail !== null) {
    await updateMessage(res.locals.user.id, data.mailboxid, data.folder, data.message, data.action)
    return res.status(200).json({message: "Updated message to " + data.action})

  } else {
    return res.status(500).json({message: "Internal server error"})
  }
})


import {Request, Response, Router} from "express";
import {deleteMessage, getMessage, markMessageRead, markMessageUnread} from "../../services/mailboxUserService";
import {validateRequest} from "../../utils/validation";

export const MessagesHandler = Router({mergeParams: true});

// /:mailboxid/:folder/messages/

interface FolderInput { mailboxid: string; folder: string }
interface BatchInput extends FolderInput { action: string; ids: number[] }
MessagesHandler.post("/batch", async (req: Request, res: Response) => {
  const {data, error} = validateRequest<BatchInput>({
    mailboxid: "uuid",
    folder: "string",
    action: (v: any) => ["delete", "read", "unread"].includes(v),
    ids: "number[]"
  }, {...req.body, ...req.params});
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});

  switch (data.action) {
    case "delete":
      await deleteMessage(res.locals.user.id, data.mailboxid, data.folder, data.ids)
      return res.status(200).json({deleted: data.ids})
    case "read":
      await markMessageRead(res.locals.user.id, data.mailboxid, data.folder, data.ids)
      return res.status(200).json({markedAsRead: data.ids})
    case "unread":
      await markMessageUnread(res.locals.user.id, data.mailboxid, data.folder, data.ids)
      return res.status(200).json({markedAsUnread: data.ids})
  }
})

interface MessageInput extends FolderInput { message: number }
MessagesHandler.get("/:message", async (req: Request, res: Response) => {
  const {data, error} = validateRequest<MessageInput>({mailboxid: "uuid", folder: "string", message: "number"}, req.params);
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});

  const messageDetail = await getMessage(res.locals.user.id, data.mailboxid, data.folder, data.message)
  await markMessageRead(res.locals.user.id, data.mailboxid, data.folder, data.message)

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
    await deleteMessage(res.locals.user.id, data.mailboxid, data.folder, data.message)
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
    switch (data.action) {
      case "read":
        await markMessageRead(res.locals.user.id, data.mailboxid, data.folder, data.message)
        break;
      case "unread":
        await markMessageUnread(res.locals.user.id, data.mailboxid, data.folder, data.message)
        break;
    }
    return res.status(200).json({message: "Updated message to " + data.action})

  } else {
    return res.status(500).json({message: "Internal server error"})
  }
})


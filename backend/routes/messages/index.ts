import {Request, Response, Router} from "express";
import {deleteMessage, getMessage} from "../../services/mailboxUserService";
import {validateRequest} from "../../utils/validation";

export const MessagesHandler = Router({mergeParams: true});

// /:mailboxid/:folder/messages/

interface FolderInput { mailboxid: string; folder: string }
interface BatchInput extends FolderInput { action: "delete"; ids: number[] }
MessagesHandler.post("/batch", async (req: Request, res: Response) => {
  const {data, error} = validateRequest<BatchInput>({
    mailboxid: "uuid",
    folder: "string",
    action: (v: any) => ["delete"].includes(v),
    ids: "number[]"
  }, {...req.body, ...req.params});
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});

  switch (data.action) {
    case "delete":
      await deleteMessage(res.locals.user.id, data.mailboxid, data.folder, data.ids)
      return res.status(200).json({deleted: data.ids})
  }
})

interface MessageInput extends FolderInput { message: number }
MessagesHandler.get("/:message", async (req: Request, res: Response) => {
  const {data, error} = validateRequest<MessageInput>({mailboxid: "uuid", folder: "string", message: "number"}, req.params);
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});

  const messageDetail = await getMessage(res.locals.user.id, data.mailboxid, data.folder, data.message)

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
    return res.status(200).json(messageDetail)

  } else {
    return res.status(500).json({message: "Internal server error"})
  }
})

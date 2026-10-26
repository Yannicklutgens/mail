import {Request, Response, Router} from "express";
import {deleteMessage, getMessage} from "../../services/mailboxUserService";

export const MessagesHandler = Router({mergeParams: true});

// /:mailboxid/:folder/messages/:message

MessagesHandler.get("/", async (req: Request, res: Response) => {
  const {mailboxid, folder, message} = req.params;

  if(!mailboxid || !folder || !message) {
    return res.status(500).json({message: "Mailbox id, folder or message cannot be empty"});
  }

  if(typeof mailboxid !== "string" || typeof folder !== "string" || typeof message !== "string") {
    return res.status(500).json({message: "Invalid mailbox id or folder"});
  }

  if(isNaN(parseInt(message))) {
    return res.status(500).json({message: "Invalid message"})
  }

  const messageID = parseInt(message)

  if(mailboxid.trim() === "" || folder.trim() === "") {
    return res.status(500).json({message: "Mailbox id or folder cannot be empty"});
  }

  const messageDetail = await getMessage(res.locals.user.id, mailboxid, folder, messageID)

  if(messageDetail !== null) {
    return res.status(200).json(messageDetail)

  } else {
    return res.status(500).json({message: "Internal server error"})
  }
})

MessagesHandler.delete("/", async (req: Request, res: Response) => {
  const {mailboxid, folder, message} = req.params;

  if(!mailboxid || !folder || !message) {
    return res.status(500).json({message: "Mailbox id, folder or message cannot be empty"});
  }

  if(typeof mailboxid !== "string" || typeof folder !== "string" || typeof message !== "string") {
    return res.status(500).json({message: "Invalid mailbox id or folder"});
  }

  if(isNaN(parseInt(message))) {
    return res.status(500).json({message: "Invalid message"})
  }

  const messageID = parseInt(message)

  if(mailboxid.trim() === "" || folder.trim() === "") {
    return res.status(500).json({message: "Mailbox id or folder cannot be empty"});
  }

  const messageDetail = await getMessage(res.locals.user.id, mailboxid, folder, messageID)

  if(messageDetail !== null) {
    await deleteMessage(res.locals.user.id, mailboxid, folder, messageID)
    return res.status(200).json(messageDetail)

  } else {
    return res.status(500).json({message: "Internal server error"})
  }
})
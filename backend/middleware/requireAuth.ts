import {NextFunction, Response, Request} from "express";
import {verifyAccessToken} from "../services/tokenService";

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Missing access token" });
  }

  const user = await verifyAccessToken(header.slice(7));
  if (user == null) {
    return res.status(401).json({ message: "Invalid or expired access token" });
  }

  res.locals.user = user;
  next();

}

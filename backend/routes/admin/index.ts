import {Router} from "express";
import {requireAuth} from "../../middleware/requireAuth";
import {UsersHandler} from "./users";
import {requireRole} from "../../middleware/requireRole";
import { Role } from "../../models/user.model";

export const AdminRouter = Router();

AdminRouter.use(requireAuth, requireRole(Role.ADMIN))
AdminRouter.use("/users", UsersHandler)
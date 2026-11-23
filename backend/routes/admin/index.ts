import {Router} from "express";
import {requireAuth} from "../../middleware/requireAuth";
import {UsersHandler} from "./users";
import {requireRole} from "../../middleware/requireRole";
import { Role } from "../../models/user.model";
import {AdminMailboxesHandler} from "./mailboxes";
import {DashboardHandler} from "./dashboard";

export const AdminRouter = Router();

AdminRouter.use(requireAuth, requireRole(Role.ADMIN))
AdminRouter.use("/users", UsersHandler)
AdminRouter.use("/mailboxes", AdminMailboxesHandler)
AdminRouter.use("/dashboard", DashboardHandler)
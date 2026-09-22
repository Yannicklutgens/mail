import { Router, Request, Response } from "express";
import {createUser, getUserFromUsername} from "../services/authService";
import {getRegistration, invalidateRegistrationToken} from "../services/registrationService";

export const RegistrationRouter = Router();

RegistrationRouter.get("/:token", async (req: Request, res: Response) => {
    const token = req.params.token as string | null;
    if(!token) {
        return res.status(500).json({message: "Internal server error"})
    }
    const registrationStatus = await getRegistration(token);
    if(registrationStatus == null) {
        return res.status(500).json({message: "Internal server error"})
    } else {
        if(registrationStatus) return res.status(200).send()
        return res.status(404).json({message: "No registration request found"})
    }
})

RegistrationRouter.post("/:token", async (req: Request, res: Response) => {
    const token = req.params.token as string | null;
    const { username, password } = req.body;
    if(!token || !username || !password) {
        return res.status(500).json({message: "Internal server error"})
    }
    if(username.trim() == "" || password.trim() == "") {
        return res.status(500).json({message: "Internal server error"})
    }
    const registration = await getRegistration(token);
    if(registration == null) {
        return res.status(500).json({message: "Internal server error"})
    } else {
        if(!registration) return res.status(404).json({message: "No registration request found"})

        const user = await getUserFromUsername(username);
        if (user) {
            return res.status(500).json({message: "Username is already taken"});
        }

        const invalidated = await invalidateRegistrationToken(token);
        if(invalidated) {
            const result = await createUser(username, password, registration.role)
            if(result) {
                return res.status(200).json({mesesage: "Account has been created"})
            }
        }
        return res.status(500).json({mesesage: "Internal server error"})

    }
})

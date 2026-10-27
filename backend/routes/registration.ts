import { Router, Request, Response } from "express";
import {createUser, getUserFromUsername} from "../services/authService";
import {getRegistration, invalidateRegistrationToken} from "../services/registrationService";
import {validateRequest} from "../utils/validation";

export const RegistrationRouter = Router();

RegistrationRouter.get("/:token", async (req: Request, res: Response) => {
    const {data, error} = validateRequest({token: "string"}, req.params);
    if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});

    const registrationStatus = await getRegistration(data.token);
    if(registrationStatus == null) {
        return res.status(500).json({message: "Internal server error"})
    } else {
        if(registrationStatus) return res.status(200).send()
        return res.status(404).json({message: "No registration request found"})
    }
})

interface RegisterInput { token: string; username: string; password: string }
RegistrationRouter.post("/:token", async (req: Request, res: Response) => {
    const {data, error} = validateRequest<RegisterInput>({token: "string", username: "string", password: "password"}, {...req.body, ...req.params});
    if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});
    const {token, username, password} = data;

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

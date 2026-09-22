import { Router, Request, Response } from "express";
import {
    authService,
    createUser,
    getRegistration,
    getUserFromUsername,
    invalidateRegistrationToken
} from "../services/authService";
import {
    generateAccessToken,
    generateRefreshToken, hashToken,
    invalidateRefreshToken,
    verifyRefreshToken
} from "../services/tokenService";
import { User } from "../models/user.model";
import { env } from "../config/env";
import {getConnection} from "../db/database";
import {Registration} from "../models/registration.model";

export const AuthRouter = Router();

AuthRouter.post("/me", async (req: Request, res: Response) => {
    const { refresh_token } = req.cookies;
    if (!refresh_token) {
        return res.status(401).json({ message: "No refresh token" })
    }
    const verified_row = await verifyRefreshToken(refresh_token)
    if(verified_row !== null) {
        const user: User = {
            id: verified_row.user.id,
            username: verified_row.user.username,
            role: verified_row.user.role,
            created_at: verified_row.user.created_at
        }
        res.cookie("refresh_token", verified_row.token_new, {
            httpOnly: true,
            secure: env.isProduction,
            sameSite: "lax",
            path: "/",
            maxAge: 30 * 24 * 60 * 60 * 1000,
        })
        return res.status(200).json({user, access_token: generateAccessToken(user)})
    } else {
        res.clearCookie("refresh_token", {
            httpOnly: true,
            secure: env.isProduction,
            sameSite: "lax",
            path: "/",
        });
        return res.status(401).json({message: "Refresh token is invalid"})
    }
});

AuthRouter.post("/login", async (req: Request, res: Response) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(500).json({
            message: "Username or password cannot be empty",
        });
    }

    try {
        const dbUser = await authService.login(username,password);
        if (dbUser !== null) {
            const refresh_token = generateRefreshToken(dbUser)
            const access_token = generateAccessToken(dbUser);

            const user: User = {
                id: dbUser.id,
                username: dbUser.username,
                role: dbUser.role,
                created_at: dbUser.created_at
            }

            res.cookie("refresh_token", refresh_token, {
                httpOnly: true,
                secure: env.isProduction,
                sameSite: "lax",
                path: "/",
                maxAge: 30 * 24 * 60 * 60 * 1000,
            })

            return res.status(200).json({ user, access_token });
        } else {
            return res.status(401).json({ message: "Username or password incorrect" });
        }
    } catch (err) {
        console.error(err);
        return res.status(500).json({ message: "Internal server error" });
    }
});

AuthRouter.post("/logout", async (req: Request, res: Response) => {
    const { refresh_token } = req.cookies;
    if (!refresh_token) {
        return res.status(401).json({ message: "No refresh token" })
    }
    if(await invalidateRefreshToken(refresh_token)) {
        res.clearCookie("refresh_token", {
            httpOnly: true,
            secure: env.isProduction,
            sameSite: "lax",
            path: "/",
        });
        return res.status(200).json({message: "success"})
    } else {
        res.clearCookie("refresh_token", {
            httpOnly: true,
            secure: env.isProduction,
            sameSite: "lax",
            path: "/",
        });
        return res.status(500).json({message: "Internal server error"})
    }
})

// AuthRouter.post("/register", async (req: Request, res: Response) => {
//     const { username, password } = req.body;
//
//     if (!username || !password) {
//         return res.status(500).json({
//             message: "Username or password cannot be empty",
//         });
//     }
//
//     if(await authService.createUser(username, password)) {
//         // TODO: RETURN ACCESS/REFRESH TOKEN
//         res.status(200).json({
//             "message": "success"
//         })
//     }
// });

AuthRouter.get("/registration/:token", async (req: Request, res: Response) => {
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

AuthRouter.post("/registration/:token", async (req: Request, res: Response) => {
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
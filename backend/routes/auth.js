import { Router } from 'express';
const authService = '../services/authService.js'

export const AuthRouter = Router();

AuthRouter.get("/me", (req, res) => {
    res.json({"success": true})
})

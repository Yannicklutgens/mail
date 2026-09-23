import express from "express";
import { Router, Request, Response } from "express";
import {requireAuth} from "./middleware/requireAuth";

const app = express();


// app.use(cors({
//   origin: "http://localhost:8080",
//   credentials: true
// }))

app.use(express.json());

app.use(requireAuth)

// GET: / -> return all mail accounts
// POST: / -> create mail account
// GET: /:id -> return one account
// DELETE: /:id -> delete one account
// PUT: /:id -> update account

app.get("/", (req: Request, res: Response) => {
  res.json([])
})


app.listen(3000, "0.0.0.0", async () => {
  console.log("listening on localhost:3000");
});
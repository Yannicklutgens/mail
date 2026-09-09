import express from "express";
import cors from "cors";
import * as database from "./db/database";
import { AuthRouter } from "./routes/auth";

const app = express();

app.use(cors())

app.use(express.json());
app.use("/auth", AuthRouter);

app.listen(3000, "0.0.0.0", async () => {
  try {
    await database.startUp().then(() => {
      console.log("Database connection started");
    });
  } catch (e) {
    throw e;
  }
  console.log("listening on localhost:3000");
});
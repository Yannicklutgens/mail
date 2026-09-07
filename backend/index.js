const express = require("express")
const database = require("./db/database")

const { AuthRouter } = require('./routes/auth')

const app = express();

app.use(express.json())

app.use("/api/auth", AuthRouter)

app.listen(3000, "0.0.0.0" , async () => {
    try {
        await database.startUp().then(() => {
            console.log("Database connection started")
        })
    } catch (e) {
        throw e
    }
    console.log("listening on localhost:3000")
})
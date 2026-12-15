import express from "express"
import path from "path"
import cors from "cors"
import materialsRouter from "./routes/materials.router"
import suppliersRouter from "./routes/suppliers.router"
import coilsRouter from "./routes/coils.router"
import partNumbersRouter from "./routes/partNumbers.router"
import diesRouter from "./routes/dies.router"
import pressesRouter from "./routes/presses.router"
import ordersRouter from "./routes/orders.router"
import finishedProductsRouter from "./routes/finishedProducts.router"
import homeRouter from "./routes/home.router"
import traceabilityRouter from "./routes/traceability.router"
import authRouter from "./routes/auth.router"
import usersRouter from "./routes/users.router"
import rolesRouter from "./routes/roles.router"
import changeLogRouter from "./routes/changeLog.router"
import displayRouter from "./routes/display.router"
import db from "./config/db"
import { handleErrors, notFound } from "./middleware"
import { loadUser, requireUser } from "./middleware/auth"
import colors from "colors"
import swaggerUi from "swagger-ui-express"
import swaggerSpec from "./config/swagger"

export async function connectDB() {
    await db.authenticate()
    console.log(colors.bgGreen.bold("Connected to DB"))
}

const server = express()

// credentials: in development the client is on another port, and its cookie must come along
server.use(cors({ origin: process.env.FRONTEND_URL, credentials: true }))
server.use(express.json())
// The press screens: with the screens' key, not a session
server.use("/api/display", displayRouter)
server.use("/api", loadUser)

server.use("/api/auth", authRouter)
server.use("/api/users", usersRouter)
server.use("/api/roles", rolesRouter)
server.use("/api/change-log", changeLogRouter)
// From here on, only for whoever is signed in
server.use("/api", requireUser)
server.use("/api/materials", materialsRouter)
server.use("/api/suppliers", suppliersRouter)
server.use("/api/coils", coilsRouter)
server.use("/api/part-numbers", partNumbersRouter)
server.use("/api/dies", diesRouter)
server.use("/api/presses", pressesRouter)
server.use("/api/orders", ordersRouter)
server.use("/api/finished-products", finishedProductsRouter)
server.use("/api/home", homeRouter)
server.use("/api/traceability", traceabilityRouter)
server.use("/api", notFound)

if (process.env.NODE_ENV !== "production") {
    server.use("/docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec))
}

if (process.env.CLIENT_DIST) {
    const clientDist = path.resolve(process.env.CLIENT_DIST)
    server.use(express.static(clientDist))
    server.get("/{*splat}", (req, res) => {
        res.sendFile(path.join(clientDist, "index.html"))
    })
}

server.use(notFound)
server.use(handleErrors)

export default server

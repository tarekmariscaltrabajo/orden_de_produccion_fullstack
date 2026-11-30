import express from "express"
import path from "path"
import cors from "cors"
import materialsRouter from "./routes/materials.router"
import coilsRouter from "./routes/coils.router"
import db from "./config/db"
import { handleErrors, notFound } from "./middleware"
import colors from "colors"
import swaggerUi from "swagger-ui-express"
import swaggerSpec from "./config/swagger"

export async function connectDB() {
    await db.authenticate()
    console.log(colors.bgGreen.bold("Connected to DB"))
}

const server = express()

server.use(cors({ origin: process.env.FRONTEND_URL }))
server.use(express.json())

server.use("/api/materials", materialsRouter)
server.use("/api/coils", coilsRouter)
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

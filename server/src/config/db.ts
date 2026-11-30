import { Sequelize } from "sequelize-typescript"

if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is empty or undefined. Add a valid DATABASE_URL to the .env file")
}
const db = new Sequelize(process.env.DATABASE_URL, {
    models: [],
    logging: process.env.NODE_ENV === "development" ? console.log : false
})

export default db

import "dotenv/config"
import db from "../config/db"
import { rescueAdmin } from "../handlers/user"
import { normalUsername, USERNAME } from "../validators/user"

// npm run admin:create -- ana "Ana Torres"
async function main() {
    const username = normalUsername(process.argv[2] ?? "")
    const name = process.argv[3]?.trim().replace(/\s+/g, " ")
    if (!USERNAME.test(username) || (name && name.length > 80)) {
        throw new Error('Usage: npm run admin:create -- username "Full Name"')
    }
    db.options.logging = false
    const { created, secret } = await rescueAdmin(username, name)
    console.log(created ? "Administrator created" : "New password for the administrator")
    console.log(`  User:               ${username}`)
    console.log(`  Temporary password: ${secret}`)
    console.log("It is shown only once. The app asks for another one on the first sign-in")
}

main()
    .catch((error: Error) => {
        console.error(error.message)
        process.exitCode = 1
    })
    .finally(() => db.close())

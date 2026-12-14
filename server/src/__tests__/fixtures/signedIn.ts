import supertest from "supertest"
import type { Express } from "express"
import Role, { PERMISSIONS } from "../../models/Role.model"
import Session from "../../models/Session.model"
import User from "../../models/User.model"
import { hashToken } from "../../handlers/credentials"

const TOKEN = "a-token-for-the-tests"

// Opens the session of who makes the requests below, once the tables are there. It lasts
// whatever the date some tests set
export async function signIn() {
    const role = await Role.create({ name: "Líder", permissions: [...PERMISSIONS] })
    const user = await User.create({
        username: "laura",
        name: "Laura Vega",
        roleId: role.id,
        secretHash: "none",
        mustChangeSecret: false
    })
    await Session.create({
        tokenHash: hashToken(TOKEN),
        userId: user.id,
        expiresAt: new Date("2100-01-01")
    })
}

// supertest, with that session in every request
export default function request(app: Express) {
    return supertest.agent(app).set("Cookie", `session=${TOKEN}`)
}

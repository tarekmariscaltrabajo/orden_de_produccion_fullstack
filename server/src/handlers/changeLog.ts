import { RequestHandler } from "express"
import { matchedData } from "express-validator"
import { Op, Sequelize, WhereOptions } from "sequelize"
import { PLANT_TIME_ZONE } from "../config/plant"
import ChangeLog from "../models/ChangeLog.model"
import Role from "../models/Role.model"
import User from "../models/User.model"
import { findPage } from "../domain/pagination"
import { likeContains } from "../domain/search"

// The day of the change, in the plant's time zone
const changeDay = Sequelize.cast(
    Sequelize.fn("timezone", PLANT_TIME_ZONE, Sequelize.col("ChangeLog.createdAt")),
    "DATE"
)

// Everything that was changed, the newest first. The role is the one the person has today: the
// log does not keep the one they had
export const getChanges: RequestHandler = async (req, res) => {
    const { page = 1, limit = 20, search, userId, entity, dateFrom, dateTo } = matchedData(req)

    const conditions: WhereOptions<ChangeLog>[] = []
    // What the plant calls the record: the order's number, the coil's folio, a code or a name
    if (search) conditions.push({ label: { [Op.iLike]: likeContains(search) } })
    if (userId) conditions.push({ userId })
    if (entity) conditions.push({ entity })
    // Both days count
    if (dateFrom) conditions.push(Sequelize.where(changeDay, Op.gte, dateFrom))
    if (dateTo) conditions.push(Sequelize.where(changeDay, Op.lte, dateTo))

    const { rows, meta } = await findPage(page, limit, (window) =>
        ChangeLog.findAndCountAll({
            where: { [Op.and]: conditions },
            attributes: { exclude: ["userId"] },
            include: [
                {
                    model: User,
                    attributes: ["id", "name"],
                    include: [{ model: Role, attributes: ["id", "name", "isAdmin"] }]
                }
            ],
            // By id and not by date: two changes of one request can have the same time
            order: [["id", "DESC"]],
            ...window
        })
    )
    res.json({ data: rows, meta })
}

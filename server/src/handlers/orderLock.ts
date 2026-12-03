import { Transaction } from "sequelize"
import ProductionOrder from "../models/ProductionOrder.model"

// Locks the order's row until the transaction ends, and gives its status as it is now. Every
// write on an order takes this lock first: closing it, taking it out, and its hours. So two of
// them never interleave: the second waits for the first, then sees the status it left. A check
// made before the transaction is only a quick answer, since the order can change meanwhile
export async function lockedStatus(orderId: number, transaction: Transaction) {
    const order = await ProductionOrder.findByPk(orderId, {
        attributes: ["id", "status"],
        transaction,
        lock: transaction.LOCK.UPDATE
    })
    return order!.status
}

"use strict"

// Every movement of finished product (PT) of a part number: the good pieces of a closed order,
// an adjustment, or an exit to a customer. Its stock is their sum. The orders closed before
// this table existed get their entries here, so their pieces count
/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.sequelize.transaction(async (transaction) => {
            await queryInterface.createTable(
                "finished_product_movements",
                {
                    id: {
                        type: Sequelize.INTEGER,
                        autoIncrement: true,
                        primaryKey: true,
                        allowNull: false
                    },
                    partNumberId: {
                        type: Sequelize.INTEGER,
                        allowNull: false,
                        references: { model: "part_numbers", key: "id" },
                        onUpdate: "CASCADE",
                        onDelete: "RESTRICT"
                    },
                    kind: {
                        type: Sequelize.ENUM("production", "adjustment", "exit"),
                        allowNull: false
                    },
                    quantity: {
                        type: Sequelize.INTEGER,
                        allowNull: false
                    },
                    day: {
                        type: Sequelize.DATEONLY,
                        allowNull: false
                    },
                    orderId: {
                        type: Sequelize.INTEGER,
                        references: { model: "production_orders", key: "id" },
                        onUpdate: "CASCADE",
                        onDelete: "RESTRICT"
                    },
                    reference: {
                        type: Sequelize.STRING(100)
                    },
                    reason: {
                        type: Sequelize.STRING(255)
                    },
                    createdAt: {
                        type: Sequelize.DATE,
                        allowNull: false
                    },
                    updatedAt: {
                        type: Sequelize.DATE,
                        allowNull: false
                    }
                },
                { transaction }
            )
            // An order enters each of its part numbers once
            await queryInterface.addConstraint("finished_product_movements", {
                fields: ["partNumberId", "orderId"],
                type: "unique",
                name: "finished_product_movements_partNumberId_orderId_key",
                transaction
            })

            // The closed orders of before: the good pieces of each part number, on the plant's
            // day they closed, in the order they closed
            await queryInterface.sequelize.query(
                `INSERT INTO "finished_product_movements"
                    ("partNumberId", "kind", "quantity", "day", "orderId", "createdAt", "updatedAt")
                SELECT op."partNumberId", 'production', SUM(hp."pieces"),
                    (COALESCE(o."closedAt", o."updatedAt") AT TIME ZONE 'America/Mexico_City')::date,
                    o."id", COALESCE(o."closedAt", o."updatedAt"), COALESCE(o."closedAt", o."updatedAt")
                FROM "production_orders" o
                JOIN "production_order_parts" op ON op."orderId" = o."id"
                JOIN "production_order_hours" h ON h."orderId" = o."id"
                JOIN "production_order_hour_parts" hp ON hp."hourId" = h."id" AND hp."orderPartId" = op."id"
                WHERE o."status" = 'closed'
                GROUP BY op."partNumberId", o."id"
                HAVING SUM(hp."pieces") > 0
                ORDER BY COALESCE(o."closedAt", o."updatedAt"), o."id", op."partNumberId"`,
                { transaction }
            )
        })
    },

    async down(queryInterface) {
        await queryInterface.sequelize.transaction(async (transaction) => {
            await queryInterface.dropTable("finished_product_movements", { transaction })
            await queryInterface.sequelize.query(
                'DROP TYPE IF EXISTS "enum_finished_product_movements_kind"',
                { transaction }
            )
        })
    }
}

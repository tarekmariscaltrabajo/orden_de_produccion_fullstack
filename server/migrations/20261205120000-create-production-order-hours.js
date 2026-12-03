"use strict"

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.sequelize.transaction(async (transaction) => {
            await queryInterface.createTable(
                "production_order_hours",
                {
                    id: {
                        type: Sequelize.INTEGER,
                        autoIncrement: true,
                        primaryKey: true,
                        allowNull: false
                    },
                    orderId: {
                        type: Sequelize.INTEGER,
                        allowNull: false,
                        references: { model: "production_orders", key: "id" },
                        onUpdate: "CASCADE",
                        onDelete: "CASCADE"
                    },
                    hour: {
                        type: Sequelize.INTEGER,
                        allowNull: false
                    },
                    shift: {
                        type: Sequelize.INTEGER,
                        allowNull: false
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
            await queryInterface.addConstraint("production_order_hours", {
                fields: ["orderId", "hour"],
                type: "unique",
                name: "production_order_hours_orderId_hour_key",
                transaction
            })

            await queryInterface.createTable(
                "production_order_hour_parts",
                {
                    id: {
                        type: Sequelize.INTEGER,
                        autoIncrement: true,
                        primaryKey: true,
                        allowNull: false
                    },
                    hourId: {
                        type: Sequelize.INTEGER,
                        allowNull: false,
                        references: { model: "production_order_hours", key: "id" },
                        onUpdate: "CASCADE",
                        onDelete: "CASCADE"
                    },
                    orderPartId: {
                        type: Sequelize.INTEGER,
                        allowNull: false,
                        references: { model: "production_order_parts", key: "id" },
                        onUpdate: "CASCADE",
                        onDelete: "CASCADE"
                    },
                    pieces: {
                        type: Sequelize.INTEGER,
                        allowNull: false
                    },
                    scrapPieces: {
                        type: Sequelize.INTEGER,
                        allowNull: false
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
            await queryInterface.addConstraint("production_order_hour_parts", {
                fields: ["hourId", "orderPartId"],
                type: "unique",
                name: "production_order_hour_parts_hourId_orderPartId_key",
                transaction
            })
        })
    },

    async down(queryInterface) {
        await queryInterface.sequelize.transaction(async (transaction) => {
            await queryInterface.dropTable("production_order_hour_parts", { transaction })
            await queryInterface.dropTable("production_order_hours", { transaction })
        })
    }
}

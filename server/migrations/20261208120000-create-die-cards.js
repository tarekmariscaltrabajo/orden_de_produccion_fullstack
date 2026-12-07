"use strict"

// The cards of each die: the green or red one an order closes with, a red one sent from the
// catalog, and each release after a repair. A red card puts the die in repair until it is
// released; inRepair keeps that on the die, so a new order can check it at once
/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.sequelize.transaction(async (transaction) => {
            await queryInterface.createTable(
                "die_cards",
                {
                    id: {
                        type: Sequelize.INTEGER,
                        autoIncrement: true,
                        primaryKey: true,
                        allowNull: false
                    },
                    dieId: {
                        type: Sequelize.INTEGER,
                        allowNull: false,
                        references: { model: "dies", key: "id" },
                        onUpdate: "CASCADE",
                        onDelete: "RESTRICT"
                    },
                    kind: {
                        type: Sequelize.ENUM("green", "red", "released"),
                        allowNull: false
                    },
                    orderId: {
                        type: Sequelize.INTEGER,
                        references: { model: "production_orders", key: "id" },
                        onUpdate: "CASCADE",
                        onDelete: "RESTRICT"
                    },
                    day: {
                        type: Sequelize.DATEONLY,
                        allowNull: false
                    },
                    reason: {
                        type: Sequelize.STRING(255)
                    },
                    maintenanceFolio: {
                        type: Sequelize.STRING(30)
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
            // An order closes with one card
            await queryInterface.addConstraint("die_cards", {
                fields: ["orderId"],
                type: "unique",
                name: "die_cards_orderId_key",
                transaction
            })
            await queryInterface.addColumn(
                "dies",
                "inRepair",
                { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
                { transaction }
            )
        })
    },

    async down(queryInterface) {
        await queryInterface.sequelize.transaction(async (transaction) => {
            await queryInterface.removeColumn("dies", "inRepair", { transaction })
            await queryInterface.dropTable("die_cards", { transaction })
            await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_die_cards_kind"', {
                transaction
            })
        })
    }
}

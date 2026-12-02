"use strict"

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.sequelize.transaction(async (transaction) => {
            await queryInterface.createTable(
                "production_orders",
                {
                    id: {
                        type: Sequelize.INTEGER,
                        autoIncrement: true,
                        primaryKey: true,
                        allowNull: false
                    },
                    number: {
                        type: Sequelize.INTEGER,
                        allowNull: false,
                        unique: true
                    },
                    coilId: {
                        type: Sequelize.INTEGER,
                        allowNull: false,
                        references: { model: "steel_coils", key: "id" },
                        onUpdate: "CASCADE",
                        onDelete: "RESTRICT"
                    },
                    coilSequence: {
                        type: Sequelize.INTEGER,
                        allowNull: false
                    },
                    dieId: {
                        type: Sequelize.INTEGER,
                        allowNull: false,
                        references: { model: "dies", key: "id" },
                        onUpdate: "CASCADE",
                        onDelete: "RESTRICT"
                    },
                    pressId: {
                        type: Sequelize.INTEGER,
                        allowNull: false,
                        references: { model: "presses", key: "id" },
                        onUpdate: "CASCADE",
                        onDelete: "RESTRICT"
                    },
                    shift: {
                        type: Sequelize.INTEGER,
                        allowNull: false
                    },
                    orderDate: {
                        type: Sequelize.DATEONLY,
                        allowNull: false
                    },
                    lot: {
                        type: Sequelize.STRING(20),
                        allowNull: false
                    },
                    startWeightKg: {
                        type: Sequelize.DECIMAL(10, 2),
                        allowNull: false
                    },
                    grossWeightKg: {
                        type: Sequelize.DECIMAL(14, 10),
                        allowNull: false
                    },
                    scrapPercent: {
                        type: Sequelize.DECIMAL(5, 2),
                        allowNull: false
                    },
                    strokes: {
                        type: Sequelize.INTEGER,
                        allowNull: false
                    },
                    status: {
                        type: Sequelize.ENUM("open", "closed", "inactive"),
                        allowNull: false,
                        defaultValue: "open"
                    },
                    inactiveReason: {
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
            await queryInterface.addConstraint("production_orders", {
                fields: ["coilId", "coilSequence"],
                type: "unique",
                name: "production_orders_coilId_coilSequence_key",
                transaction
            })
        })
    },

    async down(queryInterface) {
        await queryInterface.sequelize.transaction(async (transaction) => {
            await queryInterface.dropTable("production_orders", { transaction })
            await queryInterface.sequelize.query(
                'DROP TYPE IF EXISTS "enum_production_orders_status"',
                { transaction }
            )
        })
    }
}

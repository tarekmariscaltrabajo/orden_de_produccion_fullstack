"use strict"

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.sequelize.transaction(async (transaction) => {
            await queryInterface.createTable(
                "production_order_parts",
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
                    partNumberId: {
                        type: Sequelize.INTEGER,
                        allowNull: false,
                        references: { model: "part_numbers", key: "id" },
                        onUpdate: "CASCADE",
                        onDelete: "RESTRICT"
                    },
                    position: {
                        type: Sequelize.ENUM("left", "right", "center"),
                        allowNull: false
                    },
                    piecesPerStroke: {
                        type: Sequelize.INTEGER,
                        allowNull: false
                    },
                    goalPieces: {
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
            await queryInterface.addConstraint("production_order_parts", {
                fields: ["orderId", "partNumberId"],
                type: "unique",
                name: "production_order_parts_orderId_partNumberId_key",
                transaction
            })
        })
    },

    async down(queryInterface) {
        await queryInterface.sequelize.transaction(async (transaction) => {
            await queryInterface.dropTable("production_order_parts", { transaction })
            await queryInterface.sequelize.query(
                'DROP TYPE IF EXISTS "enum_production_order_parts_position"',
                { transaction }
            )
        })
    }
}

"use strict"

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.sequelize.transaction(async (transaction) => {
            await queryInterface.addColumn(
                "part_numbers",
                "dieId",
                {
                    type: Sequelize.INTEGER,
                    references: { model: "dies", key: "id" },
                    onUpdate: "CASCADE",
                    onDelete: "RESTRICT"
                },
                { transaction }
            )
            await queryInterface.addColumn(
                "part_numbers",
                "position",
                { type: Sequelize.ENUM("left", "right", "center") },
                { transaction }
            )
            await queryInterface.addConstraint("part_numbers", {
                fields: ["dieId", "position"],
                type: "unique",
                name: "part_numbers_dieId_position_key",
                transaction
            })
        })
    },

    async down(queryInterface) {
        await queryInterface.sequelize.transaction(async (transaction) => {
            await queryInterface.removeColumn("part_numbers", "position", { transaction })
            await queryInterface.removeColumn("part_numbers", "dieId", { transaction })
            await queryInterface.sequelize.query(
                'DROP TYPE IF EXISTS "enum_part_numbers_position"',
                { transaction }
            )
        })
    }
}

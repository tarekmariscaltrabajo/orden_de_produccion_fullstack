"use strict"

// What an order says when it closes: its tips and tails, whether its coil's steel ran out,
// the leftover weighed when it did not, and when it closed
/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.sequelize.transaction(async (transaction) => {
            await queryInterface.addColumn(
                "production_orders",
                "tipsAndTailsKg",
                { type: Sequelize.DECIMAL(10, 2) },
                { transaction }
            )
            await queryInterface.addColumn(
                "production_orders",
                "steelFinished",
                { type: Sequelize.BOOLEAN },
                { transaction }
            )
            await queryInterface.addColumn(
                "production_orders",
                "leftoverKg",
                { type: Sequelize.DECIMAL(10, 2) },
                { transaction }
            )
            await queryInterface.addColumn(
                "production_orders",
                "closedAt",
                { type: Sequelize.DATE },
                { transaction }
            )
        })
    },

    async down(queryInterface) {
        await queryInterface.sequelize.transaction(async (transaction) => {
            for (const column of ["closedAt", "leftoverKg", "steelFinished", "tipsAndTailsKg"]) {
                await queryInterface.removeColumn("production_orders", column, { transaction })
            }
        })
    }
}

"use strict"

// A coil of another material than its die's runs only when someone in the plant authorizes
// it: the order keeps who did and why. Both empty when the coil is of the die's material
/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.sequelize.transaction(async (transaction) => {
            await queryInterface.addColumn(
                "production_orders",
                "otherMaterialAuthorizedBy",
                { type: Sequelize.STRING(80) },
                { transaction }
            )
            await queryInterface.addColumn(
                "production_orders",
                "otherMaterialReason",
                { type: Sequelize.STRING(255) },
                { transaction }
            )
        })
    },

    async down(queryInterface) {
        await queryInterface.sequelize.transaction(async (transaction) => {
            for (const column of ["otherMaterialReason", "otherMaterialAuthorizedBy"]) {
                await queryInterface.removeColumn("production_orders", column, { transaction })
            }
        })
    }
}

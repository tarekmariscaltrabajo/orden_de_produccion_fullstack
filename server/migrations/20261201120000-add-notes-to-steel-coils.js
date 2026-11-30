"use strict"

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn("steel_coils", "notes", {
            type: Sequelize.STRING(255)
        })
    },

    async down(queryInterface) {
        await queryInterface.removeColumn("steel_coils", "notes")
    }
}

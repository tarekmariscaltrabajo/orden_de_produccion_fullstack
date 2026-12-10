"use strict"

// The supplier of a coil, next to its invoice. Optional while the coils of before get theirs
/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn("steel_coils", "supplierId", {
            type: Sequelize.INTEGER,
            references: { model: "suppliers", key: "id" },
            onUpdate: "CASCADE",
            onDelete: "RESTRICT"
        })
    },

    async down(queryInterface) {
        await queryInterface.removeColumn("steel_coils", "supplierId")
    }
}

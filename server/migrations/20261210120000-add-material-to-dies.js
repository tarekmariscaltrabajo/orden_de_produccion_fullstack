"use strict"

// The material of the coils a die runs: each batch of coils ordered for a die gets that
// material's code. Optional while the dies of before get theirs. A material is of one die only
/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.sequelize.transaction(async (transaction) => {
            await queryInterface.addColumn(
                "dies",
                "materialId",
                {
                    type: Sequelize.INTEGER,
                    references: { model: "materials", key: "id" },
                    onUpdate: "CASCADE",
                    onDelete: "RESTRICT"
                },
                { transaction }
            )
            await queryInterface.addConstraint("dies", {
                fields: ["materialId"],
                type: "unique",
                name: "dies_materialId_key",
                transaction
            })
        })
    },

    async down(queryInterface) {
        await queryInterface.removeColumn("dies", "materialId")
    }
}

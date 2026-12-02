"use strict"

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("die_presses", {
            dieId: {
                type: Sequelize.INTEGER,
                allowNull: false,
                primaryKey: true,
                references: { model: "dies", key: "id" },
                onUpdate: "CASCADE",
                onDelete: "CASCADE"
            },
            pressId: {
                type: Sequelize.INTEGER,
                allowNull: false,
                primaryKey: true,
                references: { model: "presses", key: "id" },
                onUpdate: "CASCADE",
                onDelete: "CASCADE"
            },
            createdAt: {
                type: Sequelize.DATE,
                allowNull: false
            },
            updatedAt: {
                type: Sequelize.DATE,
                allowNull: false
            }
        })
    },

    async down(queryInterface) {
        await queryInterface.dropTable("die_presses")
    }
}

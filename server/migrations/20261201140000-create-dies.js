"use strict"

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("dies", {
            id: {
                type: Sequelize.INTEGER,
                autoIncrement: true,
                primaryKey: true,
                allowNull: false
            },
            name: {
                type: Sequelize.STRING(80),
                allowNull: false,
                unique: true
            },
            kind: {
                type: Sequelize.ENUM("LR", "C"),
                allowNull: false
            },
            piecesPerStroke: {
                type: Sequelize.INTEGER,
                allowNull: false,
                defaultValue: 1
            },
            speedGpm: {
                type: Sequelize.INTEGER
            },
            notes: {
                type: Sequelize.STRING(255)
            },
            isActive: {
                type: Sequelize.BOOLEAN,
                allowNull: false,
                defaultValue: true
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
        await queryInterface.dropTable("dies")
        await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_dies_kind"')
    }
}

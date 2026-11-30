"use strict"

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("steel_coils", {
            id: {
                type: Sequelize.INTEGER,
                autoIncrement: true,
                primaryKey: true,
                allowNull: false
            },
            folio: {
                type: Sequelize.INTEGER,
                allowNull: false,
                unique: true
            },
            materialId: {
                type: Sequelize.INTEGER,
                allowNull: false,
                references: { model: "materials", key: "id" },
                onUpdate: "CASCADE",
                onDelete: "RESTRICT"
            },
            invoice: {
                type: Sequelize.STRING(50),
                allowNull: false
            },
            coilNumber: {
                type: Sequelize.STRING(50),
                allowNull: false
            },
            weightKg: {
                type: Sequelize.DECIMAL(10, 2),
                allowNull: false
            },
            widthMm: {
                type: Sequelize.DECIMAL(10, 4),
                allowNull: false
            },
            thicknessMm: {
                type: Sequelize.DECIMAL(10, 4),
                allowNull: false
            },
            feedMm: {
                type: Sequelize.DECIMAL(10, 4),
                allowNull: false
            },
            grossWeightKg: {
                type: Sequelize.DECIMAL(14, 10),
                allowNull: false
            },
            scrapPercent: {
                type: Sequelize.DECIMAL(5, 2),
                allowNull: false,
                defaultValue: 2
            },
            status: {
                type: Sequelize.ENUM("available", "in_process", "partial", "consumed", "inactive"),
                allowNull: false,
                defaultValue: "available"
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
        })
    },

    async down(queryInterface) {
        await queryInterface.dropTable("steel_coils")
        await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_steel_coils_status"')
    }
}

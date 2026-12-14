"use strict"

// Who uses the app: their role, how they sign in and the sessions they have open. The plant's
// five roles come with the tables, so the first administrator can be created right away
/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        const id = {
            type: Sequelize.INTEGER,
            autoIncrement: true,
            primaryKey: true,
            allowNull: false
        }
        const timestamps = {
            createdAt: { type: Sequelize.DATE, allowNull: false },
            updatedAt: { type: Sequelize.DATE, allowNull: false }
        }

        await queryInterface.sequelize.transaction(async (transaction) => {
            await queryInterface.createTable(
                "roles",
                {
                    id,
                    name: { type: Sequelize.STRING(50), allowNull: false, unique: true },
                    isAdmin: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
                    ...timestamps
                },
                { transaction }
            )

            await queryInterface.createTable(
                "users",
                {
                    id,
                    username: { type: Sequelize.STRING(30), allowNull: false, unique: true },
                    name: { type: Sequelize.STRING(80), allowNull: false },
                    roleId: {
                        type: Sequelize.INTEGER,
                        allowNull: false,
                        references: { model: "roles", key: "id" },
                        onUpdate: "CASCADE",
                        onDelete: "RESTRICT"
                    },
                    secretHash: { type: Sequelize.STRING(255), allowNull: false },
                    mustChangeSecret: {
                        type: Sequelize.BOOLEAN,
                        allowNull: false,
                        defaultValue: true
                    },
                    isActive: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
                    failedAttempts: {
                        type: Sequelize.INTEGER,
                        allowNull: false,
                        defaultValue: 0
                    },
                    lockedUntil: { type: Sequelize.DATE },
                    lastLoginAt: { type: Sequelize.DATE },
                    ...timestamps
                },
                { transaction }
            )

            await queryInterface.createTable(
                "sessions",
                {
                    id,
                    tokenHash: { type: Sequelize.STRING(64), allowNull: false, unique: true },
                    userId: {
                        type: Sequelize.INTEGER,
                        allowNull: false,
                        references: { model: "users", key: "id" },
                        onUpdate: "CASCADE",
                        onDelete: "CASCADE"
                    },
                    expiresAt: { type: Sequelize.DATE, allowNull: false },
                    ...timestamps
                },
                { transaction }
            )

            const now = new Date()
            await queryInterface.bulkInsert(
                "roles",
                ["Operador", "Inspector", "Almacén", "Líder", "Administrador"].map((name) => ({
                    name,
                    isAdmin: name === "Administrador",
                    createdAt: now,
                    updatedAt: now
                })),
                { transaction }
            )
        })
    },

    async down(queryInterface) {
        await queryInterface.sequelize.transaction(async (transaction) => {
            await queryInterface.dropTable("sessions", { transaction })
            await queryInterface.dropTable("users", { transaction })
            await queryInterface.dropTable("roles", { transaction })
        })
    }
}

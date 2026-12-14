"use strict"

// What each person changed and when, with the values before and after. Only added to: a change
// is never edited or deleted
/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.sequelize.transaction(async (transaction) => {
            await queryInterface.createTable(
                "change_log",
                {
                    id: {
                        type: Sequelize.INTEGER,
                        autoIncrement: true,
                        primaryKey: true,
                        allowNull: false
                    },
                    userId: {
                        type: Sequelize.INTEGER,
                        references: { model: "users", key: "id" },
                        onUpdate: "CASCADE",
                        onDelete: "RESTRICT"
                    },
                    entity: { type: Sequelize.STRING(30), allowNull: false },
                    entityId: { type: Sequelize.INTEGER, allowNull: false },
                    label: { type: Sequelize.STRING(100), allowNull: false },
                    action: { type: Sequelize.STRING(30), allowNull: false },
                    changes: { type: Sequelize.JSONB, allowNull: false },
                    detail: { type: Sequelize.JSONB },
                    createdAt: { type: Sequelize.DATE, allowNull: false }
                },
                { transaction }
            )
            await queryInterface.addIndex("change_log", ["entity", "entityId"], {
                name: "change_log_entity_entityId",
                transaction
            })
            await queryInterface.addIndex("change_log", ["createdAt"], {
                name: "change_log_createdAt",
                transaction
            })
        })
    },

    async down(queryInterface) {
        await queryInterface.dropTable("change_log")
    }
}

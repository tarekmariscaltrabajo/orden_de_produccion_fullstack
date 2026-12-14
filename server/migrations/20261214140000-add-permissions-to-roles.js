"use strict"

// What each role can do. The administrator's role keeps an empty list: it can do everything,
// whatever the list says. A new role, or one the plant already renamed, starts without any
const PERMISSIONS = {
    Operador: ["capture_hours"],
    Inspector: ["capture_hours", "manage_orders", "manage_coils", "record_exits"],
    Almacén: ["manage_coils", "record_exits"],
    Líder: [
        "capture_hours",
        "manage_orders",
        "manage_coils",
        "record_exits",
        "authorize_material",
        "deactivate",
        "adjust_stock",
        "manage_catalogs"
    ]
}

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.sequelize.transaction(async (transaction) => {
            await queryInterface.addColumn(
                "roles",
                "permissions",
                {
                    type: Sequelize.ARRAY(Sequelize.STRING(30)),
                    allowNull: false,
                    defaultValue: []
                },
                { transaction }
            )
            await queryInterface.addColumn(
                "roles",
                "isActive",
                { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
                { transaction }
            )
            for (const [name, permissions] of Object.entries(PERMISSIONS)) {
                await queryInterface.sequelize.query(
                    `UPDATE "roles" SET "permissions" = ARRAY[:permissions]::varchar(30)[] WHERE "name" = :name AND NOT "isAdmin"`,
                    { replacements: { name, permissions }, transaction }
                )
            }
        })
    },

    async down(queryInterface) {
        await queryInterface.sequelize.transaction(async (transaction) => {
            for (const column of ["isActive", "permissions"]) {
                await queryInterface.removeColumn("roles", column, { transaction })
            }
        })
    }
}

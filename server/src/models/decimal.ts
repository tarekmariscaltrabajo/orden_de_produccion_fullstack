import { DataType, Model } from "sequelize-typescript"

// PostgreSQL returns numeric columns as text, so the JSON would carry "1.6965812500".
// Each getter turns its column back into a number for the API.
export function decimal(precision: number, scale: number, name: string) {
    return {
        type: DataType.DECIMAL(precision, scale),
        allowNull: false,
        get(this: Model) {
            const value = this.getDataValue(name)
            return value === null || value === undefined ? value : Number(value)
        }
    }
}

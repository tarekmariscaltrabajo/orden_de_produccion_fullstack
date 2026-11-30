import swaggerJSDoc from "swagger-jsdoc"

const swaggerSpec = swaggerJSDoc({
    definition: {
        openapi: "3.0.3",
        info: {
            title: "Orden de Produccion API",
            version: "1.0.0",
            description: "REST API to record production orders and trace steel coils"
        },
        paths: {}
    },
    apis: ["./src/docs/*.yaml"]
})

export default swaggerSpec

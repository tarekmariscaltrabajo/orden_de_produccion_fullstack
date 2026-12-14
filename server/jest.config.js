/** @type {import('jest').Config} */
module.exports = {
    testPathIgnorePatterns: ["/node_modules/", "/dist/", "/fixtures/"],
    testEnvironment: "node",
    setupFiles: ["<rootDir>/jest.setup.ts"],
    transform: {
        "^.+\\.ts$": [
            "@swc/jest",
            {
                jsc: {
                    parser: { syntax: "typescript", decorators: true },
                    transform: { legacyDecorator: true }
                }
            }
        ]
    }
}

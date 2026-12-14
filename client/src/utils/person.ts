import type { Person } from "../types/user"

// How to greet somebody: María, for María López
export const firstName = (name: string) => name.split(" ")[0]

// The letters of their circle: ML for María López, A for Ana
export function initials(name: string) {
    const [first, second] = name.split(" ")
    return [first, second]
        .map((word) => word?.[0] ?? "")
        .join("")
        .toUpperCase()
}

// Who did it, after when: " por María López". Nothing when the app does not know
export const byPerson = (person: Person) => (person ? ` por ${person.name}` : "")

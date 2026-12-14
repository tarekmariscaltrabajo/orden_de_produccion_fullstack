// % and _ are LIKE wildcards: escape them, and the escape character, so they match themselves
export const likeContains = (text: string) => `%${text.replace(/[\\%_]/g, "\\$&")}%`

// The same, for text that must start with it
export const likeStartsWith = (text: string) => `${text.replace(/[\\%_]/g, "\\$&")}%`

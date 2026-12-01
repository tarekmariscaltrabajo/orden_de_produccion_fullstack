// % and _ are LIKE wildcards: escape them, and the escape character, so they match themselves
export const likeContains = (text: string) => `%${text.replace(/[\\%_]/g, "\\$&")}%`

// María, MARIA and maria are the same user: a tablet's keyboard adds capitals and accents on
// its own. \p{M} are the accents once they are apart from their letter
export const normalUsername = (value: string) =>
    value.trim().normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()

export const USERNAME = /^[a-z0-9](?:[a-z0-9._-]{0,28}[a-z0-9])$/

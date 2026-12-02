// The record id in the address. Only plain digits count: Number() would also read "016", "0x10"
// or "1e3", and open another record at an address that is not its own. Anything else becomes
// NaN, which the API answers with a 400: the "not found" card
export function idFrom(value: string | undefined): number {
    return value !== undefined && /^[1-9]\d{0,14}$/.test(value) ? Number(value) : NaN
}

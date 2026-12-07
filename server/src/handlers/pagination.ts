// The rows of a page and what the list says about its pages
export type Page<T> = {
    rows: T[]
    meta: { page: number; limit: number; total: number; totalPages: number }
}

type Window = { limit: number; offset: number }
type Found<T> = { count: number; rows: T[] }

// One page of a list. A page past the last one gives the last, so a link kept from before
// still shows rows after the list shrinks; an empty list answers page 1
export async function findPage<T>(
    page: number,
    limit: number,
    find: (window: Window) => Promise<Found<T>>
): Promise<Page<T>> {
    const pageOf = (page: number, { count, rows }: Found<T>): Page<T> => ({
        rows,
        meta: { page, limit, total: count, totalPages: Math.ceil(count / limit) }
    })
    const windowOf = (page: number) => ({ limit, offset: (page - 1) * limit })

    const found = await find(windowOf(page))
    const last = Math.ceil(found.count / limit)
    if (page <= last) return pageOf(page, found)
    if (last === 0) return pageOf(1, found)
    return pageOf(last, await find(windowOf(last)))
}

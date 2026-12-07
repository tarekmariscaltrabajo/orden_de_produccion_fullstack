import { Link } from "react-router"

type PaginationProps = {
    page: number
    totalPages: number
    pageUrl: (page: number) => string
}

export default function Pagination({ page, totalPages, pageUrl }: PaginationProps) {
    if (totalPages <= 1) {
        return null
    }

    const linkClass =
        "btn-secondary flex h-10 items-center rounded-lg border border-line-strong bg-white px-4 text-sm font-semibold"
    const disabledClass =
        "flex h-10 cursor-not-allowed items-center rounded-lg border border-line bg-white px-4 text-sm text-ink-soft/60"

    return (
        <nav aria-label="Páginas" className="flex items-center justify-between gap-3">
            <p className="text-sm text-ink-soft">
                Página {page} de {totalPages}
            </p>
            <div className="flex gap-2">
                {page > 1 ? (
                    <Link to={pageUrl(page - 1)} className={linkClass}>
                        Anterior
                    </Link>
                ) : (
                    <span className={disabledClass}>Anterior</span>
                )}
                {page < totalPages ? (
                    <Link to={pageUrl(page + 1)} className={linkClass}>
                        Siguiente
                    </Link>
                ) : (
                    <span className={disabledClass}>Siguiente</span>
                )}
            </div>
        </nav>
    )
}

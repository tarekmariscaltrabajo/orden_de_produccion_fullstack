import type { ReactNode } from "react"
import { Link } from "react-router"
import { useCan } from "../hooks/useCan"

type CatalogLinkProps = {
    to: string
    title?: string
    className?: string
    // What makes it look like a link, left out when it is only text
    linkClassName?: string
    children: ReactNode
}

// A die or a part number that leads to its edit screen, only for whoever can edit the catalogs.
// For the rest it is its name
export default function CatalogLink({
    to,
    title,
    className = "",
    linkClassName = "text-accent underline",
    children
}: CatalogLinkProps) {
    if (!useCan()("manage_catalogs")) {
        return (
            <span title={title} className={className}>
                {children}
            </span>
        )
    }
    return (
        <Link to={to} title={title} className={`${className} ${linkClassName}`}>
            {children}
        </Link>
    )
}

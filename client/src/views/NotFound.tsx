import { MapIcon } from "@heroicons/react/24/outline"
import MessageCard, { MessageCardLink } from "../components/MessageCard"

// An address that leads to no screen. A record that does not exist has its own text, in the
// error screen
export default function NotFound() {
    return (
        <MessageCard
            Icon={MapIcon}
            title="Ups, esta página no existe"
            message="No pudimos encontrar la página que buscas."
            actions={<MessageCardLink to="/">Ir al inicio</MessageCardLink>}
        />
    )
}

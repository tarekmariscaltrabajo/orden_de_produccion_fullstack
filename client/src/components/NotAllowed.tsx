import { LockClosedIcon } from "@heroicons/react/24/outline"
import MessageCard, { MessageCardLink } from "./MessageCard"

// In place of a screen the person's role does not let them use, like one opened by its address
export default function NotAllowed() {
    return (
        <MessageCard
            Icon={LockClosedIcon}
            title="Tu rol no puede hacer esto"
            message="Si lo necesitas para tu trabajo, pídeselo a un administrador."
            actions={<MessageCardLink to="/">Ir al inicio</MessageCardLink>}
        />
    )
}

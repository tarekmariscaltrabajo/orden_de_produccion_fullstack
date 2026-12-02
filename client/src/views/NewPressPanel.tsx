import { useState } from "react"
import { CheckCircleIcon } from "@heroicons/react/24/outline"
import { useActionData, useOutletContext } from "react-router"
import type { newPressAction } from "../actions/pressActions"
import PressForm from "../components/PressForm"
import type { PressPanelContext } from "./Presses"

export default function NewPressPanel() {
    const { suggestedNumber } = useOutletContext<PressPanelContext>()
    const actionData = useActionData<typeof newPressAction>()
    const created = actionData && "created" in actionData ? actionData.created : undefined
    const errors = actionData && "errors" in actionData ? actionData.errors : undefined

    // A new key empties the form, only after a press is saved: an error keeps what was typed
    const [formKey, setFormKey] = useState(0)
    const [lastCreatedId, setLastCreatedId] = useState<number>()
    if (created && created.id !== lastCreatedId) {
        setLastCreatedId(created.id)
        setFormKey(formKey + 1)
    }

    return (
        <>
            <h2 className="text-lg font-bold">Nueva prensa</h2>
            {created && (
                <p
                    role="status"
                    className="flex items-center gap-2 rounded-lg bg-success-bg px-3 py-2 text-sm text-success"
                >
                    <CheckCircleIcon className="size-5 shrink-0" strokeWidth={2} />
                    Se guardó la prensa {created.number}
                </p>
            )}
            <PressForm
                key={formKey}
                errors={errors}
                submitLabel="Guardar"
                suggestedNumber={suggestedNumber}
            />
        </>
    )
}

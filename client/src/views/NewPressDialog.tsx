import { useActionData, useOutletContext } from "react-router"
import type { newPressAction } from "../actions/pressActions"
import PressDialog from "../components/PressDialog"
import PressForm from "../components/PressForm"
import type { PressDialogContext } from "./Presses"

export default function NewPressDialog() {
    const { backTo, suggestedNumber } = useOutletContext<PressDialogContext>()
    const actionData = useActionData<typeof newPressAction>()

    return (
        <PressDialog title="Nueva prensa" closeTo={backTo}>
            <PressForm
                errors={actionData?.errors}
                submitLabel="Guardar"
                cancelTo={backTo}
                suggestedNumber={suggestedNumber}
            />
        </PressDialog>
    )
}

import { useOutletContext } from "react-router"
import PressDialog from "../components/PressDialog"
import RouteError from "../components/RouteError"
import type { PressDialogContext } from "./Presses"

// When the press to edit does not open, the notice shows in the modal, over the cards, where
// the press would have been. Below the cards it would be out of sight
export default function EditPressDialogError() {
    const { backTo } = useOutletContext<PressDialogContext>()

    return (
        <PressDialog title="Editar prensa" closeTo={backTo}>
            <RouteError bare />
        </PressDialog>
    )
}

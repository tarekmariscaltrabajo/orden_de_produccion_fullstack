import { useActionData } from "react-router"
import type { newRoleAction } from "../actions/roleActions"
import RoleForm from "../components/RoleForm"

export default function NewRole() {
    const answer = useActionData<typeof newRoleAction>()
    return <RoleForm errors={answer?.errors} />
}

import { useActionData, useLoaderData } from "react-router"
import type { editRoleAction } from "../actions/roleActions"
import RoleForm from "../components/RoleForm"
import type { editRoleLoader } from "../loaders/roleLoaders"

export default function EditRole() {
    const { role } = useLoaderData<typeof editRoleLoader>()
    const answer = useActionData<typeof editRoleAction>()
    // The key starts the form over when another role is picked in the table
    return (
        <RoleForm key={role.id} role={role} errors={answer?.errors} conflict={answer?.conflict} />
    )
}

import { isAxiosError } from "axios"

// The codes of the API's errors that the client answers in its own words. The rest of them get
// the general message of each screen. A test checks that the server has every one of these
export const API_ERROR_CODES = [
    "wrong_credentials",
    "permission_denied",
    "secret_is_the_temporary",
    "part_number_not_found",
    "hour_not_found",
    "material_does_not_exist",
    "material_inactive",
    "supplier_does_not_exist",
    "supplier_inactive",
    "role_inactive",
    "die_does_not_exist",
    "die_inactive",
    "press_does_not_exist",
    "press_inactive",
    "coil_does_not_exist",
    "code_taken",
    "name_taken",
    "number_taken",
    "folio_taken",
    "material_of_another_die",
    "position_taken",
    "hour_taken",
    "material_code_fixed",
    "part_number_code_fixed",
    "press_number_fixed",
    "die_kind_fixed",
    "die_pieces_fixed",
    "coil_data_fixed",
    "coil_in_process_stays",
    "coil_consumed_stays",
    "coil_already_inactive",
    "coil_not_inactive",
    "die_missing_part_numbers",
    "die_not_on_press",
    "coil_inactive",
    "coil_consumed",
    "coil_in_open_order",
    "coil_of_another_die",
    "goal_too_big",
    "reason_needed",
    "authorizer_username_needed",
    "authorizer_secret_needed",
    "authorizer_own_secret_needed",
    "authorizer_cannot",
    "order_hours_fixed",
    "wrong_parts",
    "order_not_open",
    "order_without_hours",
    "tips_too_heavy",
    "leftover_too_heavy",
    "closing_too_heavy",
    "order_already_inactive",
    "closed_order_stays",
    "not_enough_stock",
    "stock_below_zero",
    "day_in_future",
    "user_inactive"
] as const

export type ApiErrorCode = (typeof API_ERROR_CODES)[number]

// What the client says for some of the codes: a text, or a text and where it goes
export type ErrorMessages<T = string> = Partial<Record<ApiErrorCode, T>>

// One error of an answer. The code can be one the client does not know: then no message has it
export type ApiProblem = {
    code: ApiErrorCode
    path?: string
    details?: Record<string, unknown>
}

// What the API turned down, field by field. Nothing when the failure is not an answer of the
// API, like the network down
export function problemsOf(error: unknown): ApiProblem[] {
    const errors: unknown = isAxiosError(error) ? error.response?.data?.errors : undefined
    return Array.isArray(errors) ? errors : []
}

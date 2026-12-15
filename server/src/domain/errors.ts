// Every error the API answers, by its code. Whoever reads an answer goes by the code, so a code
// never changes once it is out; its text is only for people and can be worded better any time.
// What a validator turns down is all invalid_value, with its own text, unless it has a code here
export const ERRORS = {
    // Any request
    invalid_value: "Invalid value",
    bad_request: "Bad request",
    route_not_found: "Route not found",
    internal_error: "Internal server error",

    // Who can do it
    not_signed_in: "Sign in to continue",
    wrong_credentials: "Wrong user or PIN",
    too_many_attempts: "Too many wrong attempts. Try again in a few minutes",
    own_secret_needed: "Choose your own PIN or password first",
    admin_only: "Only an administrator can do this",
    permission_denied: "Your role cannot do this",
    screens_off: "Press screens are not set up",
    wrong_screen_key: "Wrong screen key",

    // Picking a PIN or password
    secret_already_chosen: "Only an administrator can give a new one",
    password_too_short: "Password must be at least 8 characters",
    pin_not_4_digits: "PIN must be 4 digits",
    pin_too_easy: "PIN is too easy to guess",
    secret_is_the_temporary: "Choose a different one from the temporary one",

    // The record in the address
    material_not_found: "Material not found",
    supplier_not_found: "Supplier not found",
    user_not_found: "User not found",
    role_not_found: "Role not found",
    coil_not_found: "Coil not found",
    part_number_not_found: "Part number not found",
    die_not_found: "Die not found",
    press_not_found: "Press not found",
    order_not_found: "Order not found",
    hour_not_found: "Hour not found",
    invoice_not_found: "Invoice not found",

    // A record picked in a field
    material_does_not_exist: "Material does not exist",
    material_inactive: "Material is inactive",
    supplier_does_not_exist: "Supplier does not exist",
    supplier_inactive: "Supplier is inactive",
    role_does_not_exist: "Role does not exist",
    role_inactive: "Role is inactive",
    die_does_not_exist: "Die does not exist",
    die_inactive: "Die is inactive",
    press_does_not_exist: "Press does not exist",
    press_inactive: "Press is inactive",
    coil_does_not_exist: "Coil does not exist",

    // Something only one record can have
    value_taken: "Value already exists",
    code_taken: "Code already exists",
    name_taken: "Name already exists",
    number_taken: "Number already exists",
    folio_taken: "Folio already exists",
    username_taken: "Username already exists",
    material_of_another_die: "Material belongs to another die",
    position_taken: "The die already has a part number in that position",
    hour_taken: "The order already has that hour",

    // Something that stays as it is once other records depend on it
    material_code_fixed: "Code cannot change: the material has coils",
    part_number_code_fixed: "The code cannot change once the part number is in orders",
    press_number_fixed: "Number cannot change: the press is in orders",
    die_kind_fixed: "Kind cannot change: the die has part numbers",
    die_pieces_fixed: "Pieces per stroke cannot change: the die has part numbers",
    coil_data_fixed: "Cannot change once the coil has orders",
    admin_role_fixed: "The administrator's role cannot change",

    // Part numbers
    lr_die_takes_sides: "An LR die takes a left or a right piece",
    c_die_takes_center: "A C die takes a center piece",

    // Coils going out and coming back
    coil_in_process_stays: "A coil in process cannot be deactivated",
    coil_consumed_stays: "A consumed coil cannot be deactivated",
    coil_already_inactive: "Coil is already inactive",
    coil_not_inactive: "Coil is not inactive",

    // A new order
    die_missing_part_numbers: "Die is missing part numbers",
    die_not_on_press: "The die does not run on that press",
    coil_inactive: "Coil is inactive",
    coil_consumed: "Coil is consumed",
    coil_in_open_order: "Coil is in an open order",
    coil_of_another_die: "Coil ran on another die",
    goal_too_big: "The coil gives more pieces than an order can record",
    reason_needed: "Reason is required for a coil of another material",
    authorizer_username_needed: "Username of who authorizes is required",
    authorizer_secret_needed: "PIN or password of who authorizes is required",
    authorizer_own_secret_needed: "They must choose their own PIN or password first",
    authorizer_cannot: "Their role cannot authorize another material",

    // The hours of an order, its closing and taking it out
    order_hours_fixed: "Hours change only while the order is open",
    wrong_parts: "Parts must be the order's part numbers, each once",
    order_not_open: "Only an open order can be closed",
    order_without_hours: "An order needs at least one hour to close",
    tips_too_heavy: "Tips and tails must be less than the start weight",
    leftover_too_heavy: "Leftover must be less than the start weight",
    closing_too_heavy: "Tips and tails and leftover cannot weigh more than the start weight",
    order_already_inactive: "Order is already inactive",
    closed_order_stays: "A closed order cannot be deactivated",

    // Finished product
    not_enough_stock: "Not enough stock",
    stock_below_zero: "The stock cannot go below 0",
    day_in_future: "Day cannot be in the future",

    // Users and roles
    user_inactive: "User is inactive",
    last_admin: "At least one active administrator must stay",
    role_in_use: "A role with active users cannot be deactivated"
} as const

export type ErrorCode = keyof typeof ERRORS

// One error as the API answers it: the field it is about, when there is one, and more about it
export type ApiError = {
    code: ErrorCode
    msg: string
    path?: string
    details?: Record<string, unknown>
}

export const apiError = (
    code: ErrorCode,
    path?: string,
    details?: Record<string, unknown>
): ApiError => ({ code, msg: ERRORS[code], path, details })

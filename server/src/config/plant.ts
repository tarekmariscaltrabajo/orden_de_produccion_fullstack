// The plant's time zone. Dates are stored in UTC, and a filter by day uses the plant's day:
// a coil registered at 8 p.m. belongs to that day, not to the next one in UTC.
// Mexico City has no daylight saving time since 2022, so it is UTC−6 all year
export const PLANT_TIME_ZONE = "America/Mexico_City"

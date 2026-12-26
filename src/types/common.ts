/**
 * Use `value` for the amount in the currency's minor units and `display` for the
 * formatted amount.
 */
export interface Money {
    currency: string;
    value: number;
    major_value?: string;
    display: string;
}

export interface AddressInput {
    address_1?: string;
    address_2?: string;
    city?: string;
    region?: string;
    postal_code?: string;
    country?: string;
    latitude?: string;
    longitude?: string;
}

export interface Address {
    address_1?: string | null;
    address_2?: string | null;
    city?: string | null;
    region?: string | null;
    postal_code?: string | null;
    country?: string;
    latitude?: string | null;
    longitude?: string | null;
    localized_address_display?: string;
    localized_area_display?: string;
    localized_multi_line_address_display?: string[];
}

export interface Deleted {
    deleted: boolean;
}

export type Strings = string | readonly string[];

export interface EventTime {
    timezone: string;
    utc: string;
}

export interface LocalTime extends EventTime {
    local: string;
}

/** Marketing preferences for the address on an order or attendee record. */
export interface ContactListPreferences {
    _type?:
        | "attendee_contact_list_preferences"
        | "order_contact_list_preferences";
    has_contact_list: boolean;
    has_opted_in: boolean;
}

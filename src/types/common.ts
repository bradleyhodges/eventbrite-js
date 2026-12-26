/**
 * Use `value` for the amount in the currency's minor units and `display` for the
 * formatted amount.
 */
export interface Money {
    currency: string;
    value: number;
    majorValue?: string;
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
    address1?: string | null;
    address2?: string | null;
    city?: string | null;
    region?: string | null;
    postalCode?: string | null;
    country?: string;
    latitude?: string | null;
    longitude?: string | null;
    localizedAddressDisplay?: string;
    localizedAreaDisplay?: string;
    localizedMultiLineAddressDisplay?: string[];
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
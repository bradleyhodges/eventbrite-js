/** Authored fields retain the SDK spelling, including literal dotted query keys. */
export interface Field {
    name: string;
    type: string;
    /** Explicit destination for a shared or recursive type definition. */
    typeHref?: string;
    description: string;
    required?: boolean;
    defaultValue?: string;
    values?: readonly string[];
    children?: readonly Field[];
}

const VISIBLE_CHILD_FIELDS = 30;

/**
 * Keep large nested objects navigable without losing their authored order.
 *
 * @param fields - Fields at one level of the reference tree.
 *
 * @returns The initial rows and any remaining siblings for a native disclosure.
 */
export const splitChildFields = (
    fields: readonly Field[],
): {
    visible: readonly Field[];
    remaining: readonly Field[];
} => {
    if (fields.length <= VISIBLE_CHILD_FIELDS)
        return { visible: fields, remaining: [] };
    return {
        visible: fields.slice(0, VISIBLE_CHILD_FIELDS),
        remaining: fields.slice(VISIBLE_CHILD_FIELDS),
    };
};

import { describe, expect, it } from "vitest";
import { type Field, splitChildFields } from "./reference-types";

const fields: readonly Field[] = Array.from({ length: 34 }, (_, index) => ({
    name: `event.${index}`,
    type: "Event | null",
    description: "The event returned when expanded.",
}));

describe("nested reference fields", () => {
    it("preserves literal names, order and records across the disclosure boundary", () => {
        const { visible, remaining } = splitChildFields(fields);

        expect(visible).toHaveLength(30);
        expect(remaining[0]?.name).toBe("event.30");
        expect([...visible, ...remaining]).toEqual(fields);
    });

    it("leaves small, empty and exactly full groups intact", () => {
        for (const size of [0, 1, 30]) {
            const children = fields.slice(0, size);
            const { visible, remaining } = splitChildFields(children);

            expect(visible).toBe(children);
            expect(remaining).toEqual([]);
        }
    });
});

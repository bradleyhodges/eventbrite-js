import ts from "typescript";

export interface Schema {
    $ref?: string;
    type?: string;
    enum?: (string | number)[];
    anyOf?: Schema[];
    properties?: Record<string, Schema>;
    required?: string[];
    items?: Schema;
    additionalProperties?: Schema;
    description?: string;
    deprecated?: boolean;
}

export interface Registry {
    components: Record<string, Schema>;
    /**
     * Resolve a wire representation and register any referenced models.
     *
     * @param type - A type from this registry's TypeScript program.
     *
     * @returns A schema ready to embed in the current document.
     */
    describe: (type: ts.Type) => Schema;
}

/**
 * Build JSON Schema components from the SDK's resolved TypeScript contracts.
 *
 * @param checker - The compiler instance that resolved the SDK entry point.
 *
 * @returns A schema converter and its per-document component registry.
 */
export const createRegistry = (checker: ts.TypeChecker): Registry => {
    const components: Record<string, Schema> = {};

    /**
     * Map one JSON value, factoring reusable interfaces out of nested payloads.
     *
     * @param type - A resolved property, parameter or response type.
     *
     * @returns A JSON Schema or a reference to a shared component.
     *
     * @throws {TypeError} If the type has no supported JSON representation.
     */
    const describe = (type: ts.Type): Schema => {
        // A generic selection narrows fields for callers. The wire model includes all optional relations
        const model =
            type.aliasSymbol?.name === "Expanded" &&
            type.aliasTypeArguments?.[0];
        if (model) return describe(model);

        // Preserve literal choices and distinguish nullable values from optional keys
        if (type.flags & ts.TypeFlags.Unknown) return {};
        if (type.flags & ts.TypeFlags.Null) return { type: "null" };
        if (type.flags & ts.TypeFlags.Boolean) return { type: "boolean" };
        if (type.isUnion()) {
            const members = type.types.filter(
                (item) => !(item.flags & ts.TypeFlags.Undefined),
            );
            const [first] = members;
            if (!first) throw new TypeError("No serialisable union member.");
            if (members.length === 1) return describe(first);
            if (members.every((item) => item.isStringLiteral()))
                return {
                    type: "string",
                    enum: members.map((item) => item.value),
                };
            if (members.every((item) => item.isNumberLiteral()))
                return {
                    type: "number",
                    enum: members.map((item) => item.value),
                };

            // TypeScript may split a nullable boolean into two literal branches
            const variants = members.map(describe);
            return {
                anyOf: variants.filter(
                    (item, index) =>
                        item.type !== "boolean" ||
                        variants.findIndex(
                            (entry) => entry.type === "boolean",
                        ) === index,
                ),
            };
        }

        // Handle arrays before objects to avoid documenting array prototype methods
        if (type.isStringLiteral())
            return { type: "string", enum: [type.value] };
        if (type.isNumberLiteral())
            return { type: "number", enum: [type.value] };
        if (type.flags & ts.TypeFlags.StringLike) return { type: "string" };
        if (type.flags & ts.TypeFlags.NumberLike) return { type: "number" };
        if (type.flags & ts.TypeFlags.BooleanLiteral)
            return { type: "boolean" };
        if (checker.isArrayType(type)) {
            const element = type.getNumberIndexType();
            if (!element)
                throw new TypeError("Array contract has no element type.");
            return { type: "array", items: describe(element) };
        }

        // Fail generation if a newly introduced contract would lose type information
        if (!(type.flags & ts.TypeFlags.Object) && !type.isIntersection())
            throw new TypeError(
                `Unsupported API type ${checker.typeToString(type)}`,
            );

        // Inline mapped and generic types so different instantiations cannot share a schema
        const symbol = type.getSymbol();
        const named = symbol?.declarations?.some(
            (node) => ts.isInterfaceDeclaration(node) && !node.typeParameters,
        );
        if (!symbol || !named) return objectSchema(type);

        // Reserve the component first to terminate cycles such as Order and Attendee
        const name = symbol.getName();
        if (!Object.hasOwn(components, name)) {
            components[name] = {};
            const description = ts.displayPartsToString(
                symbol.getDocumentationComment(checker),
            );
            components[name] = {
                ...objectSchema(type),
                description: description || undefined,
            };
        }
        return { $ref: `#/components/schemas/${name}` };
    };

    /**
     * Describe the fields after the compiler resolves inheritance and utility types.
     *
     * @param type - A concrete object shape.
     *
     * @returns Its wire keys, required fields and optional dictionary value schema.
     */
    const objectSchema = (type: ts.Type): Schema => {
        const properties: Record<string, Schema> = {};
        const required: string[] = [];

        // Retain property-level guidance and optionality from the source declaration
        for (const field of type.getProperties()) {
            // Native API declarations also preserve dictionary keys and leading underscores
            const key = field.getName();
            const fieldType = checker.getTypeOfSymbol(field);
            if (fieldType.flags & (ts.TypeFlags.Never | ts.TypeFlags.Undefined))
                continue;
            const description = ts.displayPartsToString(
                field.getDocumentationComment(checker),
            );
            const deprecated = field
                .getJsDocTags(checker)
                .find((tag) => tag.name === "deprecated");
            properties[key] = {
                ...describe(fieldType),
                description:
                    description ||
                    ts.displayPartsToString(deprecated?.text) ||
                    undefined,
                deprecated: deprecated ? true : undefined,
            };
            if (!(field.flags & ts.SymbolFlags.Optional)) required.push(key);
        }

        // Signed upload fields and event-to-ticket maps have caller-defined keys
        const values = type.getStringIndexType();
        return {
            type: "object",
            properties: Object.keys(properties).length ? properties : undefined,
            required: required.length ? required : undefined,
            additionalProperties: values ? describe(values) : undefined,
        };
    };

    return { components, describe };
};

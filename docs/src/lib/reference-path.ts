/** Use colon parameters in reference signatures and searches while preserving OpenAPI templates. */
export const formatReferencePath = (path: string): string =>
    path.replaceAll(/\/\{(\w+)\}(?=\/|$)/g, "/:$1");

"use client";

import { useStaticSearch } from "fumadocs-core/search/client/orama-static";
import {
    SearchDialog,
    SearchDialogClose,
    SearchDialogContent,
    SearchDialogHeader,
    SearchDialogIcon,
    SearchDialogInput,
    SearchDialogList,
    SearchDialogOverlay,
    type SharedProps,
} from "fumadocs-ui/components/dialog/search";
import { type ReactElement, useMemo, useState } from "react";
import {
    docsSearchOptions,
    normalizeQuery,
    prioritizeMatch,
} from "@/lib/search";

/** Keep queries in the browser. The first search fetches the prebuilt index. */
export const DocsSearchDialog = (props: SharedProps): ReactElement => {
    const search = useStaticSearch(docsSearchOptions);
    const items = useMemo(() => prioritizeMatch(search.data), [search.data]);
    const [input, setInput] = useState("");

    // Preserve the user's text while looking up a normalized SDK signature
    const onSearchChange = (value: string): void => {
        setInput(value);
        search.onSearchChange(normalizeQuery(value));
    };

    return (
        <SearchDialog
            {...props}
            {...search}
            search={input}
            onSearchChange={onSearchChange}
        >
            <SearchDialogOverlay />

            <SearchDialogContent>
                <SearchDialogHeader>
                    <SearchDialogIcon />

                    <SearchDialogInput />

                    <SearchDialogClose />
                </SearchDialogHeader>

                <SearchDialogList items={items} />
            </SearchDialogContent>
        </SearchDialog>
    );
};

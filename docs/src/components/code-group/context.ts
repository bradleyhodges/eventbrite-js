"use client";

import { createContext, use } from "react";

export const CodeRailContext = createContext(false);
export const useIsInsideCodeRail = (): boolean => use(CodeRailContext);

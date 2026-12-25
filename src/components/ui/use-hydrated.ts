"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** False until React handles events. A form sent before that would reload the page and lose what was typed. */
export const useHydrated = () => useSyncExternalStore(subscribe, () => true, () => false);

"use client";

import { useEffect } from "react";

/** Extends the session. Only a route can send the new cookie: a page is not allowed to set one while it renders. */
export function KeepSignedIn() {
  useEffect(() => {
    // Offline or failing: the session is still valid, and the next page tries again.
    fetch("/api/auth/get-session").catch(() => {});
  }, []);
  return null;
}

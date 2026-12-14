"use client";

import { useEffect } from "react";
import { rememberPartnerCode } from "@/lib/client/partnerCode";

/** Remembers a launch code from the link a visitor came in on, e.g. ?code=PRODUCTHUNT or ?ref=producthunt. */
export function PartnerCode() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code") ?? params.get("ref");
    if (code) rememberPartnerCode(code);
  }, []);
  return null;
}

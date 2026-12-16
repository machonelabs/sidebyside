"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CHECKOUT_PARAM, startCheckout, takeCheckoutAfterSignIn } from "@/lib/client/api";
import { ApiError, errorText } from "@/lib/client/request";
import { useAccount } from "./Account";
import { usePro, useToast } from "./Providers";

/**
 * Finishes a purchase that was interrupted by sign-in. Only the sign-in a Pro button opens returns
 * here with ?checkout=1, and that only counts with this tab's recent "buying Pro" mark, so signing in
 * from the header (or opening a shared link with the parameter) never starts checkout.
 */
export function CheckoutAfterSignIn() {
  const account = useAccount();
  const { refresh } = usePro();
  const toast = useToast();
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const started = useRef(false);
  const flagged = params.get(CHECKOUT_PARAM) === "1";

  useEffect(() => {
    if (!flagged || !account.enabled || !account.loaded || started.current) return;
    if (!account.signedIn) return;
    started.current = true;

    // Tidy the address so a refresh or a copied link doesn't carry the marker.
    const rest = new URLSearchParams(params.toString());
    rest.delete(CHECKOUT_PARAM);
    router.replace(rest.size ? `${pathname}?${rest}` : pathname, { scroll: false });

    if (!takeCheckoutAfterSignIn()) return;
    toast("Signed in. Taking you to secure checkout…");
    startCheckout().catch((e) => {
      if (e instanceof ApiError && e.status === 409) {
        // This account already owns Pro (e.g. bought on another device): nothing to pay for.
        void refresh();
        toast("Pro is already unlocked on your account.", "success");
        return;
      }
      toast(errorText(e, "Checkout couldn't start. Tap the Pro button to try again."), "error");
    });
  }, [flagged, account.enabled, account.loaded, account.signedIn, params, pathname, router, refresh, toast]);

  return null;
}

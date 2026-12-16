"use client";

import { useEffect, useRef } from "react";
import { startCheckout, takeCheckoutAfterSignIn } from "@/lib/client/api";
import { ApiError, errorText } from "@/lib/client/request";
import { useAccount } from "./Account";
import { usePro, useToast } from "./Providers";

/**
 * Finishes a purchase that was interrupted by sign-in: when a Pro button opened sign-in in this tab,
 * the buyer lands back here signed in and goes straight on to Stripe Checkout.
 */
export function CheckoutAfterSignIn() {
  const account = useAccount();
  const { refresh } = usePro();
  const toast = useToast();
  const started = useRef(false);

  useEffect(() => {
    if (!account.enabled || !account.loaded || !account.signedIn || started.current) return;
    if (!takeCheckoutAfterSignIn()) return;
    started.current = true;
    toast("Signed in. Taking you to secure checkout…");
    startCheckout().catch((e) => {
      started.current = false;
      if (e instanceof ApiError && e.status === 409) {
        // This account already owns Pro (e.g. bought on another device): nothing to pay for.
        void refresh();
        toast("Pro is already unlocked on your account.", "success");
        return;
      }
      toast(errorText(e, "Checkout couldn't start. Tap the Pro button to try again."), "error");
    });
  }, [account.enabled, account.loaded, account.signedIn, refresh, toast]);

  return null;
}

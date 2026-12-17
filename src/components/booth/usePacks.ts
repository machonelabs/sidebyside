"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { PacksStatus } from "@/lib/api-types";
import { packsApi } from "@/lib/client/api";
import type { PackAccess } from "@/lib/packs";

export interface PacksState {
  access: PackAccess;
  /** False until the first answer from the server; nothing counts as locked before then. */
  loaded: boolean;
  refresh: () => Promise<void>;
}

/** Live strip packs and the ones this account bought. Pro (including a booth partner's) unlocks every pack. */
export function usePacks(pro: boolean): PacksState {
  const [status, setStatus] = useState<PacksStatus | null>(null);
  const refresh = useCallback(async () => {
    try {
      setStatus(await packsApi.status());
    } catch {
      setStatus((s) => s ?? { live: [], owned: [], pro: false });
    }
  }, []);
  useEffect(() => {
    // The pack list comes from the server; fetch it when the booth opens and when Pro changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, [refresh, pro]);
  const access = useMemo<PackAccess>(
    () => ({ pro: pro || Boolean(status?.pro), owned: new Set(status?.owned ?? []), live: new Set(status?.live ?? []) }),
    [pro, status],
  );
  return { access, loaded: status !== null, refresh };
}

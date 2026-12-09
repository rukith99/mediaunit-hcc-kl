"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { addDonation, clearLocalDonations, derive, isPublic, isRemote, listDonations, STORAGE_KEY, type Donation, type DonationRecord } from "./donations"

const POLL_MS = 30_000

/** Loads the shared donation list, keeps it fresh, and adds new gifts. */
export function useDonations() {
  const [donations, setDonations] = useState<Donation[]>([])
  const [loaded, setLoaded] = useState(false)

  const refresh = useCallback(async () => {
    try {
      const list = await listDonations()
      setDonations(list.filter(isPublic).map((d) => ({ ...d, amount: Number(d.amount) || 0 })))
    } catch (e) {
      console.warn("Could not load donations", e)
    } finally {
      setLoaded(true)
    }
  }, [])

  useEffect(() => {
    // first load of external data after mount
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh()
    if (isRemote()) {
      const t = window.setInterval(() => void refresh(), POLL_MS)
      return () => window.clearInterval(t)
    }
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY || e.key === null) void refresh()
    }
    window.addEventListener("storage", onStorage)
    return () => window.removeEventListener("storage", onStorage)
  }, [refresh])

  const add = useCallback(async (d: DonationRecord) => {
    const result = await addDonation(d)
    if (result.donations) setDonations(result.donations.filter(isPublic).map((x) => ({ ...x, amount: Number(x.amount) || 0 })))
    return result
  }, [])

  const reset = useCallback(() => {
    clearLocalDonations()
    setDonations([])
  }, [])

  const state = useMemo(() => derive(donations), [donations])

  return { donations, state, loaded, add, refresh, reset, remote: isRemote() }
}

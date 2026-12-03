import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { PAYMENT_UI_ENABLED, readPaymentStatus, reconcilePayment, type PaymentStatusResponse } from "./paymentApi";

export function useSubscription(orderId?: string) {
  const { user, loading: authLoading } = useAuth();
  const userId = user?.id;
  const generation = useRef(0);
  const [state, setState] = useState<{ owner: string | null; data: PaymentStatusResponse | null; loading: boolean; error: boolean }>({ owner: null, data: null, loading: false, error: false });
  const refresh = useCallback(async (reconcile = false) => {
    const revision = ++generation.current;
    if (!PAYMENT_UI_ENABLED || !userId || authLoading) return;
    setState({ owner: userId, data: null, loading: true, error: false });
    try {
      if (reconcile && orderId) await reconcilePayment(orderId);
      const data = await readPaymentStatus(orderId);
      if (revision === generation.current) setState({ owner: userId, data, loading: false, error: false });
    } catch {
      if (revision === generation.current) setState({ owner: userId, data: null, loading: false, error: true });
    }
  }, [userId, authLoading, orderId]);
  useEffect(() => {
    const gen = generation;
    void refresh();
    return () => { gen.current++; };
  }, [refresh]);
  const current = state.owner === userId ? state : { data: null, loading: PAYMENT_UI_ENABLED, error: false };
  return { ...current, loading: PAYMENT_UI_ENABLED && (authLoading || current.loading), refresh, enabled: PAYMENT_UI_ENABLED };
}
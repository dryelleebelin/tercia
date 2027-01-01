import { useCallback, useEffect, useReducer, useRef, useSyncExternalStore } from "react";
import { dial as sharedDial } from "@/components/state";
import type { DialId } from "@/domain/dial/dials";
import { cancelReservation, confirmReservation, holdPiece, loadPieces } from "./api";
import { initialPanel, reduce, type Panel } from "./panel";

const REFRESH = 15_000;
const now = () => performance.now();

export interface Reservation {
  readonly panel: Panel;
  hold(number: number): Promise<void>;
  confirm(): Promise<void>;
  cancel(): Promise<void>;
  retry(): void;
  /** Avisa que a contagem chegou ao fim. */
  expire(): void;
}

export function useReservation(watched: React.RefObject<HTMLElement | null>): Reservation {
  const dial = useSyncExternalStore<DialId>(
    (changed) => sharedDial.subscribe(changed),
    () => sharedDial.value,
    () => "salmao",
  );
  const [panel, dispatch] = useReducer(reduce, dial, initialPanel);
  // Muda no começo e no fim de cada ação. A grade pedida antes ou durante chega velha e é descartada.
  const generation = useRef(0);
  const busy = useRef(false);

  const refresh = useCallback(async () => {
    const asked = generation.current;
    const answer = await loadPieces(dial);
    if (asked !== generation.current || busy.current) return;
    if (answer.ok) dispatch({ type: "loaded", answer: answer.data, at: now() });
    else dispatch({ type: "loadFailed" });
  }, [dial]);

  useEffect(() => {
    generation.current++;
    dispatch({ type: "dial", dial });
    void refresh();
  }, [dial, refresh]);

  // A cor pode mudar no meio de uma ação, e a grade pedida no fim dela é a da cor nova.
  const latestRefresh = useRef(refresh);
  useEffect(() => {
    latestRefresh.current = refresh;
  }, [refresh]);

  // Só atualiza com a grade na tela e a aba à frente.
  useEffect(() => {
    const element = watched.current;
    if (!element) return;
    let onScreen = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    const update = () => {
      const active = onScreen && !document.hidden;
      if (active === (timer !== undefined)) return;
      clearInterval(timer);
      timer = undefined;
      if (!active) return;
      void refresh();
      timer = setInterval(() => void refresh(), REFRESH);
    };
    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry?.isIntersecting ?? false;
      update();
    });
    observer.observe(element);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(timer);
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, [watched, refresh]);

  async function act(run: () => Promise<void>) {
    if (busy.current) return;
    busy.current = true;
    generation.current++;
    try {
      await run();
    } finally {
      busy.current = false;
      generation.current++;
      void latestRefresh.current();
    }
  }

  const { mine } = panel;
  return {
    panel,
    hold: (number) =>
      act(async () => {
        dispatch({ type: "asked", what: number });
        const answer = await holdPiece(dial, number);
        if (answer.ok) dispatch({ type: "held", view: answer.data, at: now() });
        else dispatch({ type: "refused", answer: answer.error, number });
      }),
    confirm: () =>
      act(async () => {
        if (!mine) return;
        dispatch({ type: "asked", what: "confirm" });
        const answer = await confirmReservation(mine.code);
        if (answer.ok) dispatch({ type: "confirmed", view: answer.data, at: now() });
        else dispatch({ type: "refused", answer: answer.error });
      }),
    cancel: () =>
      act(async () => {
        if (!mine) return;
        dispatch({ type: "asked", what: "cancel" });
        const answer = await cancelReservation(mine.code);
        if (answer.ok) dispatch({ type: "canceled" });
        else dispatch({ type: "refused", answer: answer.error });
      }),
    retry: () => {
      dispatch({ type: "retry" });
      void refresh();
    },
    expire: () => {
      dispatch({ type: "expired" });
      void refresh();
    },
  };
}

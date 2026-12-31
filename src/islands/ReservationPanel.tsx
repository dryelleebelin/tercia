import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { DIALS } from "@/domain/dial/dials";
import { NUMBERS, paddedNumber, pieceName } from "@/domain/reservation/edition";
import { countdown, type Mine, type Panel } from "./panel";
import "./reservation-panel.css";
import { useReservation } from "./useReservation";

export default function ReservationPanel() {
  const root = useRef<HTMLDivElement>(null);
  const numbers = useRef<HTMLDivElement>(null);
  const { panel, hold, confirm, cancel, retry, expire } = useReservation(numbers);
  const { mine, notice, taken, failed } = panel;

  // O botão clicado some com a mudança. O foco segue para onde a pessoa continua: o link da peça
  // confirmada ou o número que ela tinha. Um vencimento sozinho não mexe no foco.
  const { pending } = panel;
  const before = useRef({ pending, mine });
  useEffect(() => {
    const previous = before.current;
    before.current = { pending, mine };
    const answered = pending === null && ["confirm", "cancel"].includes(String(previous.pending));
    if (!answered) return;
    const target =
      mine === null
        ? `[data-number="${previous.mine?.number}"]`
        : mine.status === "confirmed" && previous.pending === "confirm" && "[data-engraved]";
    if (target) root.current?.querySelector<HTMLElement>(target)?.focus();
  }, [pending, mine]);

  return (
    <div className="panel" ref={root}>
      <div className="panel-status">
        <p className={`notice ${notice?.kind ?? ""}`} role="status">
          {notice?.text}
        </p>
        {mine ? (
          <Own
            mine={mine}
            pending={panel.pending}
            onConfirm={confirm}
            onCancel={cancel}
            onExpire={expire}
          />
        ) : (
          <p className="hint">{hintFor(panel)}</p>
        )}
      </div>

      <div className="panel-numbers" ref={numbers}>
        {failed ? (
          <div className="failure" role="alert">
            <p>Não conseguimos carregar os números. O resto da página continua funcionando.</p>
            <button type="button" className="main" onClick={retry}>
              Tentar de novo
            </button>
          </div>
        ) : (
          <Grid panel={panel} onPick={hold} loading={taken === null} />
        )}
      </div>
    </div>
  );
}

function hintFor({ dial, taken, failed }: Panel): string {
  if (failed) return "";
  if (taken === null) return "Buscando os números livres…";
  const free = NUMBERS.length - taken.length;
  const { name } = DIALS[dial];
  if (free === 0) return `Os 50 números em ${name} estão reservados. Escolha outra cor.`;
  if (free === 1) return `Resta 1 número livre em ${name}.`;
  return `${free} números livres em ${name}. Escolha o seu.`;
}

interface OwnProps {
  readonly mine: Mine;
  readonly pending: Panel["pending"];
  onConfirm(): void;
  onCancel(): void;
  onExpire(): void;
}

function Own({ mine, pending, onConfirm, onCancel, onExpire }: OwnProps) {
  const name = pieceName(mine.dial, mine.number);
  const left = useTimeLeft(mine.deadline, onExpire);
  const held = mine.status === "held";
  return (
    <div className="own">
      <p className="own-name">{name}</p>
      {held ? (
        <>
          <p>
            Presa para você por{" "}
            <span className="timer" role="timer">
              {countdown(left)}
            </span>
          </p>
          <p>
            Depois de confirmada, a reserva vale 24 horas e o número volta para a série. É uma
            demonstração: nada é cobrado.
          </p>
          <p className="sr-only" role="status">
            {left <= 60_000 ? `Falta menos de 1 minuto para confirmar o ${mine.number}.` : ""}
          </p>
        </>
      ) : (
        <p>
          Reserva confirmada até <Until iso={mine.expiresAt} />. Depois disso, o número volta para a
          série.
        </p>
      )}
      <div className="own-actions">
        {held ? (
          <button
            type="button"
            className="main"
            onClick={onConfirm}
            aria-disabled={pending !== null}
          >
            {pending === "confirm" ? "Confirmando…" : "Confirmar reserva"}
          </button>
        ) : (
          <a className="main" href={`/reserva/${mine.code}`} data-engraved>
            Ver o número gravado
          </a>
        )}
        <button type="button" className="plain" onClick={onCancel} aria-disabled={pending !== null}>
          {pending === "cancel" ? "Cancelando…" : held ? "Soltar o número" : "Cancelar reserva"}
        </button>
      </div>
      <p className="small">Escolher outro número solta este.</p>
    </div>
  );
}

function Until({ iso }: { readonly iso: string }) {
  const text = new Date(iso).toLocaleString("pt-BR", {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });
  return <time dateTime={iso}>{text}</time>;
}

function useTimeLeft(deadline: number, onEnd: () => void): number {
  const [left, setLeft] = useState(() => deadline - performance.now());
  const end = useRef(onEnd);
  useEffect(() => {
    end.current = onEnd;
  });
  useEffect(() => {
    const tick = () => {
      const remaining = deadline - performance.now();
      setLeft(remaining);
      if (remaining <= 0) {
        clearInterval(timer);
        end.current();
      }
    };
    const timer = setInterval(tick, 250);
    tick();
    return () => clearInterval(timer);
  }, [deadline]);
  return left;
}

interface GridProps {
  readonly panel: Panel;
  readonly loading: boolean;
  onPick(number: number): void;
}

/** Um só ponto de parada no Tab. Dentro da grade, quem anda são as setas. */
function Grid({ panel: { dial, taken, mine, pending, suggestion }, loading, onPick }: GridProps) {
  const [current, setCurrent] = useState(1);
  const grid = useRef<HTMLDivElement>(null);
  const own = mine?.dial === dial ? mine.number : null;
  const reserved = new Set(taken);

  function move(event: KeyboardEvent) {
    const cells = [...(grid.current?.querySelectorAll<HTMLElement>("button") ?? [])];
    const top = cells[0]?.offsetTop;
    const columns = cells.filter((cell) => cell.offsetTop === top).length;
    const next = {
      ArrowRight: current + 1,
      ArrowLeft: current - 1,
      ArrowDown: current + columns,
      ArrowUp: current - columns,
      Home: 1,
      End: NUMBERS.length,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    if (NUMBERS.includes(next)) cells[next - 1]?.focus();
  }

  return (
    <div
      className="grid"
      ref={grid}
      role="toolbar"
      aria-label={`Números em ${DIALS[dial].name}`}
      aria-busy={loading}
      onKeyDown={move}
    >
      {NUMBERS.map((number) => {
        const state = stateOf(number);
        const blocked = loading || state === "taken";
        return (
          <button
            key={number}
            type="button"
            data-number={number}
            data-state={state}
            tabIndex={number === current ? 0 : -1}
            aria-disabled={blocked || pending !== null}
            aria-pressed={state === "mine"}
            aria-label={`${paddedNumber(number)}${SPOKEN[state]}`}
            onFocus={() => setCurrent(number)}
            onClick={() => {
              if (!blocked && state !== "mine") onPick(number);
            }}
          >
            {paddedNumber(number)}
          </button>
        );
      })}
    </div>
  );

  function stateOf(number: number): keyof typeof SPOKEN {
    if (loading) return "loading";
    if (number === pending) return "pending";
    if (number === own) return "mine";
    if (reserved.has(number)) return "taken";
    return number === suggestion ? "suggested" : "free";
  }
}

const SPOKEN = {
  loading: "",
  free: "",
  pending: ", reservando",
  mine: ", seu número",
  taken: ", já reservado",
  suggested: ", o livre mais próximo",
} as const;

/**
 * A hora que os ponteiros mostram: a da pessoa, uma mais rápida, ou o caminho de volta.
 *
 * O mostrador repete a cada 12 horas. O resultado não é reduzido a esse ciclo, porque o tambor dá
 * uma volta e meia nele e saltaria.
 */
export type Speed = 1 | 10 | 60;

const DIAL = 12 * 3600;
const RETURN_SECONDS = 2;

type State =
  /** Acompanha a pessoa. `turns` são as meias voltas do dia que sobraram da última aceleração. */
  | { readonly mode: "local"; readonly turns: number }
  | { readonly mode: "free"; readonly from: number; readonly since: number }
  | { readonly mode: "returning"; readonly from: number; readonly since: number };

export class WatchClock {
  #state: State = { mode: "local", turns: 0 };
  #speed: Speed = 1;
  #paused = false;

  /**
   * @param readLocal segundos desde a meia-noite no relógio da pessoa
   * @param readElapsed um cronômetro em segundos, que não muda com o fuso nem com ajustes de hora
   */
  constructor(
    private readonly readLocal: () => number,
    private readonly readElapsed: () => number,
  ) {}

  get speed(): Speed {
    return this.#speed;
  }

  get isLocal(): boolean {
    return this.#state.mode === "local";
  }

  read(): number {
    const state = this.#state;
    switch (state.mode) {
      case "local":
        return this.readLocal() + state.turns * DIAL;
      case "free": {
        const rate = this.#paused ? 0 : this.#speed;
        return state.from + (this.readElapsed() - state.since) * rate;
      }
      case "returning": {
        const t = (this.readElapsed() - state.since) / RETURN_SECONDS;
        const target = nearestOnDial(this.readLocal(), state.from);
        if (t >= 1 - 1e-9) {
          this.#state = { mode: "local", turns: Math.round((target - this.readLocal()) / DIAL) };
          return target;
        }
        return state.from + (target - state.from) * t * t * (3 - 2 * t);
      }
    }
  }

  setSpeed(speed: Speed): void {
    if (speed === 1 && this.isLocal) return;
    this.#anchor();
    this.#speed = speed;
  }

  /** Põe os ponteiros em uma hora escolhida, de onde eles podem voltar para a hora certa. */
  showAt(seconds: number): void {
    this.#state = { mode: "free", from: seconds, since: this.readElapsed() };
    this.#speed = 1;
  }

  returnToLocal(): void {
    if (this.#state.mode !== "free") return;
    this.#state = { mode: "returning", from: this.read(), since: this.readElapsed() };
    this.#speed = 1;
    if (this.#paused) this.#settle();
  }

  setPaused(paused: boolean): void {
    if (this.#state.mode === "free") this.#anchor();
    if (paused && this.#state.mode === "returning") this.#settle();
    this.#paused = paused;
  }

  /** Recomeça a contar daqui, para a mudança de ritmo não mexer nos ponteiros. */
  #anchor(): void {
    this.#state = { mode: "free", from: this.read(), since: this.readElapsed() };
  }

  /** Chega à hora certa sem o caminho. */
  #settle(): void {
    this.#state = { mode: "local", turns: 0 };
  }
}

/** A mesma posição dos ponteiros que `seconds`, no ciclo de 12 horas mais próximo de `from`. */
function nearestOnDial(seconds: number, from: number): number {
  return seconds + Math.round((from - seconds) / DIAL) * DIAL;
}

/** Decide, nos primeiros segundos, se o aparelho dá conta da cena. */
export type Verdict = "measuring" | "smooth" | "slow";

const MINIMUM_FPS = 30;
/** Os primeiros quadros compilam os materiais e não dizem nada sobre os seguintes. */
const WARM_UP = 500;
const SAMPLE = 2000;

export class FrameMeter {
  #verdict: Verdict = "measuring";
  #last: number | undefined;
  #warm = 0;
  #sampled = 0;
  #frames = 0;

  get verdict(): Verdict {
    return this.#verdict;
  }

  /** Recebe o instante de cada quadro, em milissegundos. */
  add(now: number): Verdict {
    if (this.#verdict !== "measuring") return this.#verdict;
    const elapsed = this.#last === undefined ? 0 : now - this.#last;
    this.#last = now;
    if (this.#warm < WARM_UP) {
      this.#warm += elapsed;
    } else {
      this.#sampled += elapsed;
      this.#frames++;
      if (this.#sampled >= SAMPLE) {
        const fps = (this.#frames * 1000) / this.#sampled;
        this.#verdict = fps < MINIMUM_FPS ? "slow" : "smooth";
      }
    }
    return this.#verdict;
  }

  /** A cena vai parar de desenhar. O intervalo até o próximo quadro não conta. */
  pause(): void {
    this.#last = undefined;
  }
}

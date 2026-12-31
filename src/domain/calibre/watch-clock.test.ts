import { beforeEach, describe, expect, it } from "vitest";
import { handAngles } from "./angles";
import { WatchClock } from "./watch-clock";

const at = (h: number, m: number, s: number) => h * 3600 + m * 60 + s;
const HALF_DAY = 43_200;

let local: number;
let elapsed: number;
let clock: WatchClock;

/** Passa o tempo de verdade: a hora da pessoa e o cronômetro andam juntos. */
function wait(seconds: number) {
  local = (local + seconds) % 86_400;
  elapsed += seconds;
}

function start(time: number) {
  local = time;
  elapsed = 0;
  clock = new WatchClock(
    () => local,
    () => elapsed,
  );
}

const onDial = (seconds: number) => ((seconds % HALF_DAY) + HALF_DAY) % HALF_DAY;

beforeEach(() => start(at(10, 8, 42)));

describe("hora certa", () => {
  it("marca a hora da pessoa, mesmo depois de muito tempo sem ser lida", () => {
    expect(clock.read()).toBe(at(10, 8, 42));
    wait(600);
    expect(clock.read()).toBe(at(10, 18, 42));
    expect(clock.isLocal).toBe(true);
  });

  it("acompanha a mudança de horário de verão", () => {
    local += 3600;
    expect(clock.read()).toBe(at(11, 8, 42));
  });
});

describe("velocidade", () => {
  it.each([10, 60] as const)("a %d×, o tempo anda na proporção e sem salto", (speed) => {
    clock.setSpeed(speed);
    expect(clock.read()).toBe(at(10, 8, 42));
    wait(2);
    expect(clock.read()).toBeCloseTo(at(10, 8, 42) + 2 * speed, 9);
    expect(clock.isLocal).toBe(false);
    expect(clock.speed).toBe(speed);
  });

  it("trocar de velocidade no caminho não faz os ponteiros saltarem", () => {
    clock.setSpeed(60);
    wait(3);
    const before = clock.read();
    clock.setSpeed(10);
    expect(clock.read()).toBeCloseTo(before, 9);
    clock.setSpeed(1);
    expect(clock.read()).toBeCloseTo(before, 9);
    wait(5);
    expect(clock.read()).toBeCloseTo(before + 5, 9);
    expect(clock.isLocal).toBe(false);
  });

  it("escolher 1× na hora certa não a tira da hora certa", () => {
    clock.setSpeed(1);
    expect(clock.isLocal).toBe(true);
  });
});

describe("voltar para a hora certa", () => {
  const RETURN = 2;

  it("chega à hora da pessoa e volta a acompanhá-la", () => {
    clock.setSpeed(60);
    wait(100);
    clock.returnToLocal();
    expect(clock.speed).toBe(1);
    wait(RETURN);
    expect(onDial(clock.read())).toBeCloseTo(onDial(local), 6);
    expect(clock.isLocal).toBe(true);
    wait(60);
    expect(onDial(clock.read())).toBeCloseTo(onDial(local), 6);
  });

  it.each([
    ["adiantado 2 h", 2 * 3600, -1],
    ["adiantado 5 h", 5 * 3600, -1],
    ["adiantado 7 h", 7 * 3600, 1],
    ["adiantado 11 h", 11 * 3600, 1],
    ["adiantado 23 h", 23 * 3600, 1],
  ])("%s, vai pelo lado mais curto do mostrador", (_, ahead, direction) => {
    clock.setSpeed(60);
    wait(ahead / 59);
    const from = clock.read();
    clock.returnToLocal();
    let previous = from;
    for (let i = 0; i < 20; i++) {
      wait(RETURN / 20);
      const current = clock.read();
      expect(Math.sign(current - previous)).toBe(direction);
      previous = current;
    }
    expect(Math.abs(previous - from)).toBeLessThanOrEqual(HALF_DAY / 2 + RETURN);
  });

  it("começa e termina sem salto", () => {
    clock.setSpeed(60);
    wait(60);
    const before = clock.read();
    clock.returnToLocal();
    expect(clock.read()).toBeCloseTo(before, 6);
    wait(RETURN - 1e-6);
    const last = handAngles(clock.read());
    wait(1e-6);
    const settled = handAngles(clock.read());
    expect(settled.minutes).toBeCloseTo(last.minutes, 3);
  });

  it("já na hora certa, não faz nada", () => {
    clock.returnToLocal();
    expect(clock.isLocal).toBe(true);
    expect(clock.read()).toBe(local);
  });
});

describe("pausa", () => {
  it("acelerado, congela e continua de onde parou", () => {
    clock.setSpeed(10);
    wait(1);
    clock.setPaused(true);
    const frozen = clock.read();
    wait(30);
    expect(clock.read()).toBeCloseTo(frozen, 9);
    clock.setPaused(false);
    wait(1);
    expect(clock.read()).toBeCloseTo(frozen + 10, 9);
  });

  it("na hora certa, continua respondendo a hora da pessoa", () => {
    clock.setPaused(true);
    wait(30);
    expect(clock.read()).toBe(local);
  });

  it("pausar no meio da volta leva direto para a hora certa", () => {
    clock.setSpeed(60);
    wait(60);
    clock.returnToLocal();
    wait(0.5);
    clock.setPaused(true);
    expect(onDial(clock.read())).toBeCloseTo(onDial(local), 6);
  });
});

describe("mostrar uma hora escolhida", () => {
  it("parte dela e chega à hora da pessoa sem salto", () => {
    start(at(16, 40, 0));
    clock.showAt(at(10, 8, 42));
    expect(clock.isLocal).toBe(false);
    expect(clock.speed).toBe(1);
    expect(clock.read()).toBe(at(10, 8, 42));
    clock.returnToLocal();
    expect(clock.read()).toBe(at(10, 8, 42));
    wait(2);
    expect(onDial(clock.read())).toBeCloseTo(at(4, 40, 2), 6);
    expect(clock.isLocal).toBe(true);
  });
});

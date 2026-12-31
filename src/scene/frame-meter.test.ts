import { describe, expect, it } from "vitest";
import { FrameMeter } from "./frame-meter";

function run(meter: FrameMeter, fps: number, seconds: number, from = 0) {
  let verdict = meter.verdict;
  for (let now = from; now <= from + seconds * 1000; now += 1000 / fps) verdict = meter.add(now);
  return verdict;
}

describe("medidor de quadros", () => {
  it("aprova quem passa de 30 quadros por segundo", () => {
    expect(run(new FrameMeter(), 60, 4)).toBe("smooth");
    expect(run(new FrameMeter(), 32, 4)).toBe("smooth");
  });

  it("reprova quem fica abaixo de 30", () => {
    expect(run(new FrameMeter(), 28, 4)).toBe("slow");
    expect(run(new FrameMeter(), 3, 4)).toBe("slow");
  });

  it("espera os primeiros segundos antes de decidir", () => {
    expect(run(new FrameMeter(), 60, 1)).toBe("measuring");
  });

  it("não conta o aquecimento, quando os primeiros quadros demoram", () => {
    const meter = new FrameMeter();
    meter.add(0);
    meter.add(450);
    expect(run(meter, 60, 4, 500)).toBe("smooth");
  });

  it("não conta o tempo em que a cena ficou parada", () => {
    const meter = new FrameMeter();
    run(meter, 60, 1);
    meter.pause();
    expect(run(meter, 60, 3, 600_000)).toBe("smooth");
  });

  it("não muda de ideia depois de decidir", () => {
    const meter = new FrameMeter();
    run(meter, 60, 4);
    expect(run(meter, 5, 4, 10_000)).toBe("smooth");
  });
});

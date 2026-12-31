import { describe, expect, it, vi } from "vitest";

import { loadOnce } from "./data-files";
import { createPoolMaker, pickFromPool, readLinePool } from "./puzzle-pool";
import { PoolExhaustedError } from "./seeded-random";

/** A pool whose lines are a key, a space and a payload, such as "apple 3". */
const lineFormat = {
  keyOfLine: (line: string) => line.split(" ")[0]!,
  parseLine: (line: string, repeatKey: string) => {
    const payload = Number(line.split(" ")[1]);
    if (!Number.isInteger(payload)) throw new Error(`malformed line "${line}"`);
    return { repeatKey, payload };
  },
};
const poolFile = "apple 3\nbanana 5\ncherry x\n";
const pool = readLinePool(poolFile, lineFormat);

describe("Reading a pool file with one puzzle per line", () => {
  it("takes every line's key up front and parses a line only when its puzzle is asked for", () => {
    expect(pool.repeatKeys).toEqual(["apple", "banana", "cherry"]);
    expect(pool.has("banana")).toBe(true);
    expect(pool.has("durian")).toBe(false);
    expect(pool.lineFor("banana")).toBe("banana 5");
    expect(pool.lineFor("durian")).toBeUndefined();
    expect(pool.puzzleFor("banana")).toEqual({ repeatKey: "banana", payload: 5 });
    expect(pool.puzzleFor("durian")).toBeUndefined();
    expect(() => pool.puzzleFor("cherry")).toThrow('malformed line "cherry x"');
  });

  it("uses each line as its own repeat key when keyOfLine is omitted", () => {
    const wholeLinePool = readLinePool("alpha\nbeta\n", { parseLine: (line) => ({ value: line }) });

    expect(wholeLinePool.repeatKeys).toEqual(["alpha", "beta"]);
    expect(wholeLinePool.has("beta")).toBe(true);
    expect(wholeLinePool.puzzleFor("beta")).toEqual({ value: "beta" });
  });
});

describe("loadOnce", () => {
  it("clears the cached promise after rejection so a later call can retry", async () => {
    let attempts = 0;
    const load = loadOnce(async () => {
      attempts += 1;
      if (attempts === 1) throw new Error("transient failure");
      return "ok";
    });

    await expect(load()).rejects.toThrow("transient failure");
    await expect(load()).resolves.toBe("ok");
    await expect(load()).resolves.toBe("ok");
    expect(attempts).toBe(2);
  });
});

describe("Picking a puzzle from a pool", () => {
  const goodPool = readLinePool("apple 3\nbanana 5\n", lineFormat);

  it("always picks the same puzzle for the same seed", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(pickFromPool("seed", goodPool, new Set(), "Fruit")).toEqual(
      pickFromPool("seed", goodPool, new Set(), "Fruit"),
    );
    warn.mockRestore();
  });

  it("never picks a puzzle used before", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(pickFromPool("seed", goodPool, new Set(["apple"]), "Fruit")).toEqual({ repeatKey: "banana", payload: 5 });
    warn.mockRestore();
  });

  it("fails with PoolExhaustedError, naming the game, once every puzzle in the pool has been used", () => {
    expect(() => pickFromPool("seed", goodPool, new Set(["apple", "banana"]), "Fruit")).toThrow(PoolExhaustedError);
    expect(() => pickFromPool("seed", goodPool, new Set(["apple", "banana"]), "Fruit")).toThrow(
      "Every Fruit puzzle in the pool has been used",
    );
  });

  it("warns when fewer than 90 unused entries remain", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    pickFromPool("seed", goodPool, new Set(), "Fruit");
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("Fruit"));
    warn.mockRestore();
  });
});

describe("A maker for a pool-backed game", () => {
  const reads: string[] = [];
  const files = {
    read: async (path: string) => {
      reads.push(path);
      return "apple 3\nbanana 5\n";
    },
  };
  const maker = createPoolMaker({
    generatorVersion: "fruit@1",
    gameName: "Fruit",
    poolPath: "fruit/pool.txt",
    readPool: (file) => readLinePool(file, lineFormat),
    validate: (definition, { pool: fruitPool, usedRepeatKeys }) => {
      const { repeatKey } = definition as { repeatKey: string };
      if (usedRepeatKeys.has(repeatKey)) return ["used before"];
      return fruitPool.puzzleFor(repeatKey) ? [] : ["not in the pool"];
    },
  })(files);

  it("reads the pool once, the first time it's needed, then picks from it and validates against it", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(reads).toEqual([]);
    const picked = await maker.generate("seed", new Set(["apple"]), "2027-01-01");

    expect(picked).toEqual({ repeatKey: "banana", payload: 5 });
    expect(await maker.validate(picked, new Set(), "2027-01-01")).toEqual([]);
    expect(await maker.validate({ repeatKey: "durian" }, new Set(), "2027-01-01")).toEqual(["not in the pool"]);
    expect(reads).toEqual(["fruit/pool.txt"]);
    expect(maker.generatorVersion).toBe("fruit@1");
    warn.mockRestore();
  });
});

describe("A pool-backed maker whose puzzles depend on the date", () => {
  const maker = createPoolMaker({
    generatorVersion: "fruit@1",
    gameName: "Fruit",
    poolPath: "fruit/pool.txt",
    readPool: (file) => readLinePool(file, lineFormat),
    choicesOn: (fruitPool, date) =>
      date.endsWith("1")
        ? { repeatKeys: ["apple"], name: "first-day Fruit" }
        : { repeatKeys: fruitPool.repeatKeys, name: "Fruit" },
    validate: (_definition, { date }) => [`checked for ${date}`],
  })({ read: async () => "apple 3\nbanana 5\n" });

  it("picks only among the date's puzzles, and validates for the date", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await maker.generate("seed", new Set(), "2027-01-01")).toEqual({ repeatKey: "apple", payload: 3 });
    expect(await maker.validate({}, new Set(), "2027-01-02")).toEqual(["checked for 2027-01-02"]);
    warn.mockRestore();
  });

  it("fails, naming the date's puzzles, once they're all used", async () => {
    await expect(maker.generate("seed", new Set(["apple"]), "2027-01-01")).rejects.toThrow(
      "Every first-day Fruit puzzle in the pool has been used",
    );
  });
});

import { describe, expect, it } from "vitest";

import { createPoolMaker, pickFromPool, readLinePool } from "./puzzle-pool";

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
    expect(pool.puzzleFor("banana")).toEqual({ repeatKey: "banana", payload: 5 });
    expect(pool.puzzleFor("durian")).toBeUndefined();
    expect(() => pool.puzzleFor("cherry")).toThrow('malformed line "cherry x"');
  });
});

describe("Picking a puzzle from a pool", () => {
  const goodPool = readLinePool("apple 3\nbanana 5\n", lineFormat);

  it("always picks the same puzzle for the same seed", () => {
    expect(pickFromPool("seed", goodPool, new Set(), "Fruit")).toEqual(
      pickFromPool("seed", goodPool, new Set(), "Fruit"),
    );
  });

  it("never picks a puzzle used before", () => {
    expect(pickFromPool("seed", goodPool, new Set(["apple"]), "Fruit")).toEqual({ repeatKey: "banana", payload: 5 });
  });

  it("fails, naming the game, once every puzzle in the pool has been used", () => {
    expect(() => pickFromPool("seed", goodPool, new Set(["apple", "banana"]), "Fruit")).toThrow(
      "Every Fruit puzzle in the pool has been used",
    );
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
    expect(reads).toEqual([]);
    const picked = await maker.generate("seed", new Set(["apple"]));

    expect(picked).toEqual({ repeatKey: "banana", payload: 5 });
    expect(await maker.validate(picked, new Set())).toEqual([]);
    expect(await maker.validate({ repeatKey: "durian" }, new Set())).toEqual(["not in the pool"]);
    expect(reads).toEqual(["fruit/pool.txt"]);
    expect(maker.generatorVersion).toBe("fruit@1");
  });
});

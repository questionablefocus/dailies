import type { DataFiles } from "../data-files";
import { loadOnce } from "../data-files";
import type { PuzzleMaker } from "../puzzles";
import { parseWordList } from "../words/word-lists";
import { generateWordGuessPuzzle, WORD_GUESS_GENERATOR_VERSION } from "./generate";
import { validateWordGuessPuzzle } from "./validate";

/** The Guesswork answers, one per line. */
export const WORD_GUESS_ANSWERS_FILE = "words/word-guess-answers.txt";

/** Guesswork's maker: a seeded pick from the answers not used yet. The answers are read the first time they're needed. */
export function createGuessworkMaker(files: DataFiles): PuzzleMaker {
  const answers = loadOnce(async () => parseWordList(await files.read(WORD_GUESS_ANSWERS_FILE)));
  const answerSet = loadOnce(async () => new Set(await answers()));
  return {
    generatorVersion: WORD_GUESS_GENERATOR_VERSION,
    generate: async (seed, usedAnswers) => generateWordGuessPuzzle(seed, await answers(), usedAnswers),
    validate: async (definition, usedAnswers) =>
      validateWordGuessPuzzle(definition, { answers: await answerSet(), usedAnswers }),
  };
}

import anagramDictionaryText from "../data/words/anagram-dictionary.txt?raw";
import wordGuessAnswersText from "../data/words/word-guess-answers.txt?raw";
import wordGuessGuessesText from "../data/words/word-guess-guesses.txt?raw";
import { parseWordList, type WordLists } from "../generator/words/word-lists";

/** Parses a bundled list the first time it's needed, so checking a guess never parses the Wordsmith dictionary. */
function parsedOnFirstUse<Parsed>(parse: () => Parsed): () => Parsed {
  let parsed: Parsed | undefined;
  return () => (parsed ??= parse());
}

const wordGuessAnswers = parsedOnFirstUse(() => parseWordList(wordGuessAnswersText));
const wordGuessGuesses = parsedOnFirstUse(() => parseWordList(wordGuessGuessesText));
const wordGuessGuessSet = parsedOnFirstUse(() => new Set(wordGuessGuesses()));
const anagramDictionary = parsedOnFirstUse(() => parseWordList(anagramDictionaryText));

/** The word lists from `data/words/`, bundled into the Worker. */
export function bundledWordLists(): WordLists {
  return {
    wordGuessAnswers: wordGuessAnswers(),
    wordGuessGuesses: wordGuessGuesses(),
    anagramDictionary: anagramDictionary(),
  };
}

/** Whether a word is in the Guesswork valid-guess list. */
export function isValidWordGuess(word: string): boolean {
  return wordGuessGuessSet().has(word);
}

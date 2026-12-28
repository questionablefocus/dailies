import wordGuessGuessesText from "../data/words/word-guess-guesses.txt?raw";

let wordGuessGuesses: Set<string> | undefined;

/** Whether a word is in the Guesswork valid-guess list, bundled into the Worker from `data/words/`. */
export function isValidWordGuess(word: string): boolean {
  wordGuessGuesses ??= new Set(wordGuessGuessesText.split("\n").filter((line) => line.length > 0));
  return wordGuessGuesses.has(word);
}

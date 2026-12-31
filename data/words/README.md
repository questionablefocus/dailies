# Word lists

Used by the puzzle generators and validators; the Guesswork lists and the Wordsmith pool are bundled into the Worker. One lowercase word (a–z) per line, sorted.

| File | Words | What it is |
|---|---|---|
| `word-guess-answers.txt` | 2,210 | Guesswork answers: familiar 5-letter base forms (no plurals or past tenses) |
| `word-guess-guesses.txt` | 11,314 | Guesswork valid guesses: a broad 5-letter dictionary, a superset of the answers |
| `anagram-dictionary.txt` | 39,151 | Wordsmith dictionary: common words of 4+ letters, in US and British spellings |
| `excluded.txt` | hand-curated | Never allowed anywhere: words kept out of every list on top of the blocklist (slurs, insults, crude, sexual or bodily words), listed as base words |
| `excluded-answers.txt` | hand-curated | Allowed as a Guesswork guess, never the day's word: everyday words with a well-known offensive or crude sense ("welsh", "fanny") |
| `allowed.txt` | hand-curated | Innocent words the blocklist's inflection rule would otherwise drop ("spices") |
| `anagram-pool/` | 1,919 puzzles | Wordsmith puzzle pool, built from the dictionary: every 7-letter set with a pangram that makes 20–80 words and a max score of 50–400, with its words. `letter-sets.txt` lists the letter sets; `shard-NN.txt` hold 128 puzzles each, one per line (the letter set, then its words) |

Don't edit the three generated lists by hand. Change `excluded.txt`, `excluded-answers.txt`, `allowed.txt` or the settings in `generator/node/build-word-lists.ts`, then run:

```sh
pnpm words:build
```

The script downloads each source once into `node_modules/.cache/word-sources/`, checks it against a pinned SHA-256, and rewrites the lists, so the same inputs always give the same output. It needs `tar` and `unzip`.

When the Wordsmith dictionary changes, rebuild the puzzle pool too (a test fails until you do):

```sh
pnpm puzzles:build-pool
```

The pool only grows or shrinks the choice of future puzzles: published puzzles stay as they are, and their letter sets are never picked again.

## How the lists are built

- **Guesswork answers**: headwords (lemmas, so no inflections) from the 12dicts `2+2+3frq` frequency list, tiers 1–18, that are 5 letters, in SCOWL `english-words` up to size 50 (common words, shared US/UK spelling) and in ENABLE (drops abbreviations and proper nouns), minus `excluded-answers.txt`.
- **Guesswork guesses**: every 5-letter word in ENABLE or in SCOWL `english`/`american`/`british` words up to size 80, plus the answers.
- **Wordsmith dictionary**: words of 4+ letters in SCOWL `english`/`american`/`british` words up to size 35 ("small", everyday words) that are also in ENABLE. Size 20 missed everyday words such as "bathtub", "laundry" and "flee". Across every possible letter set this gives a median of about 98 words, so the puzzle pool keeps only letter sets that make 20–80 words.
- **Blocked words**: single words in the LDNOOBW list and `excluded.txt` are removed from every list, along with their simple inflections (`-s`, `-es`, `-d`, `-ed`, `-ing`), except words in `allowed.txt`.
- **Removing a word**: published puzzles keep the definition they were published with and are never regenerated, so check first that no published puzzle uses it: as a Guesswork answer (`SELECT puzzle_date FROM puzzles WHERE game = 'word-guess' AND repeat_key = '<word>'`) or among a Wordsmith puzzle's words (`... WHERE game = 'anagram' AND definition LIKE '%"<word>"%'`). Plays that already guessed or found it keep it. A word leaving the Wordsmith dictionary needs a pool rebuild, which can change unpublished pool puzzles' goal words: update the goal-word digest, and any line of `games/anagram/goal-words.golden.ts` for a puzzle not yet published.

## Sources and licences

| Source | Version | URL | Licence |
|---|---|---|---|
| SCOWL (Spell Checker Oriented Word Lists), Kevin Atkinson | 2020.12.07 | https://downloads.sourceforge.net/project/wordlist/SCOWL/2020.12.07/scowl-2020.12.07.tar.gz | MIT-like: free to use, copy, modify and distribute with the copyright notice (see the `Copyright` file in the archive) |
| 12dicts, Alan Beale | 6.0.2 | https://downloads.sourceforge.net/project/wordlist/12Dicts/6.0/12dicts-6.0.2.zip | Public domain; the lemmatized lists also carry AGID's MIT-like notice (Copyright 2000 Kevin Atkinson) |
| ENABLE (Enhanced North American Benchmark Lexicon) | `enable1.txt` | https://raw.githubusercontent.com/dolph/dictionary/233d25a56b9ac8bef906916ccf091a976995cce0/enable1.txt | Public domain |
| List of Dirty, Naughty, Obscene and Otherwise Bad Words (LDNOOBW), English | commit `5faf2ba` | https://raw.githubusercontent.com/LDNOOBW/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words/5faf2ba42d7b1c0977169ec3611df25a3c08eb13/en | CC BY 4.0 (used only to exclude words; not redistributed) |

SCOWL and AGID notice:

> Copyright 2000-2018 by Kevin Atkinson. Permission to use, copy, modify, distribute and sell these word lists, the associated scripts, the output created from the scripts, and its documentation for any purpose is hereby granted without fee, provided that the above copyright notice appears in all copies and that both that copyright notice and this permission notice appear in supporting documentation. Kevin Atkinson makes no representations about the suitability of this array for any purpose. It is provided "as is" without express or implied warranty.

12dicts lists were compiled by Alan Beale and released to the public domain, with a request for acknowledgment: thank you.

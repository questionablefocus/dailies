# Word lists

Used by the puzzle generators and validators; the Guesswork lists and the Wordsmith pool are bundled into the Worker. One lowercase word (a–z) per line, sorted.

| File | Words | What it is |
|---|---|---|
| `word-guess-answers.txt` | 2,202 | Guesswork answers: familiar 5-letter base forms (no plurals or past tenses), in British spelling |
| `word-guess-guesses.txt` | 11,314 | Guesswork valid guesses: a broad 5-letter dictionary, a superset of the answers |
| `anagram-dictionary.txt` | 39,828 | Wordsmith dictionary: common words of 4+ letters, in US and British spellings |
| `anagram-bonus-words.txt` | 30,103 | Wordsmith bonus words: valid but less common words of 4+ letters that aren't in the dictionary, accepted when a puzzle's letters make them but never scoring |
| `excluded.txt` | hand-curated | Never allowed anywhere: words kept out of every list on top of the blocklist (slurs, insults, crude, sexual or bodily words), listed as base words |
| `excluded-answers.txt` | hand-curated | Never the day's word, nor a Wordsmith goal word, though still a Guesswork guess (if 5 letters) and a Wordsmith scoring word: everyday words with a well-known offensive or crude sense ("welsh", "fanny"), and sexual, bodily, drug, insulting and violent words ("naked", "urine", "booze", "obese", "arson"), each with its forms |
| `excluded-bonus-words.txt` | curated | Words kept out of the bonus words, in all their forms, on top of `excluded.txt` and the profanity lists: a snapshot of Wiktionary categories (slurs, sex, the body, drugs, disease, violence, hate, trademarks) among the bonus candidates, and words added by hand |
| `allowed.txt` | hand-curated | Innocent words the blocklist's inflection rule would otherwise drop ("spices") |
| `anagram-rescued-bonus-words.txt` | hand-curated | Everyday words the bonus filters catch by accident where the catch can't be edited at its source (a SCOWL proper name such as "arctic", or a form of a profanity-list or `excluded-bonus-words.txt` word kept out for other reasons, such as "testy" and "bluish"): bonus words wherever a puzzle makes them. Unlike `allowed.txt`, which only lifts the blocklist's inflection rule for every list, it lifts the bonus words' proper-name and left-out checks, and never the blocklist or `excluded.txt` |
| `anagram-added-words.txt` | hand-curated | Everyday words ENABLE lacks, mostly modern ("email", "online", "blog"): added to the Wordsmith dictionary |
| `anagram-promoted-words.txt` | hand-curated | Common bonus words promoted to the Wordsmith dictionary, with their forms ("mini", "salsa", "laptop") |
| `anagram-spelling-pairs.txt` | 460 pairs | Generated: an American and a British spelling of one word, both in the Wordsmith dictionary ("color colour"), from VarCon |
| `anagram-pool/` | 1,883 puzzles | Wordsmith puzzle pool, built from the dictionary: every 7-letter set with a pangram that makes 20–80 words and a max score of 50–400, with its words and bonus words. `letter-sets.txt` lists the letter sets; `shard-NN.txt` hold 128 puzzles each, one per line (the letter set, its words, `|`, then its bonus words). `never-goal-words.txt` lists the dictionary words never chosen as goal words: each word in `excluded-answers.txt` and its forms with up to two endings ("spankings"). `british-spellings.txt` lists the spelling pairs some pool puzzle lists both of, so only the British spelling can be a goal word |

Don't edit the four generated lists by hand. Change `excluded.txt`, `excluded-answers.txt`, `excluded-bonus-words.txt`, `allowed.txt`, the three hand-picked Wordsmith lists or the settings in `generator/node/build-word-lists.ts`, then run:

```sh
pnpm words:build
```

The script downloads each source once into `node_modules/.cache/word-sources/`, checks it against a pinned SHA-256, and rewrites the lists, so the same inputs always give the same output. It needs `tar` and `unzip`.

When the Wordsmith dictionary, the bonus words or `excluded-answers.txt` change, rebuild the puzzle pool too (a test fails until you do):

```sh
pnpm puzzles:build-pool
```

The pool only grows or shrinks the choice of future puzzles: published puzzles stay as they are, and their letter sets are never picked again.

## How the lists are built

- **Guesswork answers**: headwords (lemmas, so no inflections) from the 12dicts `2+2+3frq` frequency list, tiers 1–18, that are 5 letters, in SCOWL `english-words` or `british-words` up to size 50 and in ENABLE (drops abbreviations and proper nouns), minus `excluded-answers.txt`. A headword spelled only the American way takes its British spelling from VarCon ("fiber" gives "fibre", "odor" gives "odour"), and so does "meter", which Britain uses only for the device, so no answer is a spelling British players would call wrong.
- **Guesswork guesses**: every 5-letter word in ENABLE or in SCOWL `english`/`american`/`british` words up to size 80, plus the answers.
- **Wordsmith dictionary**: words of 4+ letters in SCOWL `english`/`american`/`british` words up to size 35 ("small", everyday words) that are also in ENABLE. Size 20 missed everyday words such as "bathtub", "laundry" and "flee". Across every possible letter set this gives a median of about 98 words, so the puzzle pool keeps only letter sets that make 20–80 words. Two hand-picked lists join it: `anagram-added-words.txt` (words ENABLE lacks, each passing the bonus words' offensive-word filters) and `anagram-promoted-words.txt` (bonus words that are common enough to score). The build fails if an added word is in ENABLE or offensive, if a promoted word isn't a bonus word that passes every filter without a rescue, or if a word is on two of the three lists. British spellings join it wherever their American spelling is in it: each preferred British ("-ise") spelling VarCon pairs with an American spelling in the dictionary, if SCOWL lists it in `english`/`british` words up to size 35 and it passes the bonus words' offensive-word checks ("colourful", "centimetre", "enrolment", "fulfilment"; ENABLE has most British spellings already). The pairs both in the dictionary go to `anagram-spelling-pairs.txt`.
- **Wordsmith bonus words**: words of 4+ letters in SCOWL `english`/`american`/`british` words up to size 70 ("large": most dictionary words, short of size 80's rarely seen ones) that are also in ENABLE, minus the dictionary's words and words with more than 7 different letters. A published puzzle's bonus words can't be taken back, so the list leaves out generously (`buildAnagramWordLists` in `generator/node/build-word-lists.ts`, whose offensive-word checks the added words must pass too): any word SCOWL also lists capitalised or as an abbreviation up to size 70 (proper names and trademarks: "panama", "xerox", "dutch"); every form (`formsOf` in `generator/words/bonus-word-exclusions.ts`, in each spelling ending "-y", "-ie" or "-ey": regular endings, a dropped "e" ("groper"), "y" to "i" ("hussies", "sissified"), "-um", "-us", "-a" and Greek "-is" to "-a"/"-al", "-i", "-ae"/"-ar"/"-ate" and "-es", "-est", "-ess", a doubled last consonant) of every word in the LDNOOBW blocklist, `excluded.txt`, `excluded-bonus-words.txt` and two profanity lists (zautumnz/profane-words and dsojevic/profanity-list); and any word containing strong profanity ("horseshit"). `excluded-bonus-words.txt` holds a snapshot of every bonus candidate in 40 Wiktionary categories (slurs and offensive, vulgar, derogatory and religious-slur terms; sex, sexuality, genitalia, prostitution, pornography and the like; bodily fluids, faeces, urine, breasts, buttocks and menstruation; recreational and pharmaceutical drugs and poisons; diseases, pathology, symptoms, dermatology, urology, gynaecology and obstetrics; murder, violence, capital punishment and suicide; fascism and racism; genericized trademarks; taken on 2026-12-31, the build doesn't fetch them), plus words added by hand from four reviews and full readings of the list. The bar is conservative: if a word could embarrass us next to a daily puzzle, it's out, which covers slurs, hate and Nazi or fascist terms, sex, the body, drugs (medical ones too), violence and ways of killing, disease, and insults. That's 5–105 bonus words per pool puzzle (median 36), and every pool puzzle has some. A smaller SCOWL size wouldn't leak less: the share of doubtful words is about the same at every size (1–2%), so size 60 would only halve the bonus words (median 18) and size 50 leave some puzzles with none; size 80 gives a median of 81, mostly words few players know, and a pool too big to bundle. Words in `anagram-rescued-bonus-words.txt` skip the proper-name check and the `excluded-bonus-words.txt`, profanity-list and strong-profanity checks, never the blocklist or `excluded.txt`; the build fails if one isn't caught by any of those, so no rescue is left over. Everyday words that `excluded-bonus-words.txt` listed by mistake were deleted from it instead ("nanny", "hippo", "fridge").
- **Blocked words**: single words in the LDNOOBW list and `excluded.txt` are removed from every list, along with their simple inflections (`-s`, `-es`, `-d`, `-ed`, `-ing`), except words in `allowed.txt`.
- **Removing a word**: published puzzles keep the definition they were published with and are never regenerated, so check first that no published puzzle uses it: as a Guesswork answer (`SELECT puzzle_date FROM puzzles WHERE game = 'word-guess' AND repeat_key = '<word>'`) or among a Wordsmith puzzle's words (`... WHERE game = 'anagram' AND definition LIKE '%"<word>"%'`). Plays that already guessed or found it keep it. A word leaving the Wordsmith dictionary needs a pool rebuild, which can change unpublished pool puzzles' goal words: update the goal-word digest, and any line of `games/anagram/goal-words.golden.ts` for a puzzle not yet published.

## Sources and licences

| Source | Version | URL | Licence |
|---|---|---|---|
| SCOWL (Spell Checker Oriented Word Lists), Kevin Atkinson | 2020.12.07 | https://downloads.sourceforge.net/project/wordlist/SCOWL/2020.12.07/scowl-2020.12.07.tar.gz | MIT-like: free to use, copy, modify and distribute with the copyright notice (see the `Copyright` file in the archive) |
| VarCon (Variant Conversion Info), Kevin Atkinson and Benjamin Titze | 2020.12.07 | https://downloads.sourceforge.net/project/wordlist/VarCon/2020.12.07/varcon-2020.12.07.tar.gz | MIT-like, as SCOWL: free to use, copy, modify and distribute with the copyright notice (see its `README`) |
| 12dicts, Alan Beale | 6.0.2 | https://downloads.sourceforge.net/project/wordlist/12Dicts/6.0/12dicts-6.0.2.zip | Public domain; the lemmatized lists also carry AGID's MIT-like notice (Copyright 2000 Kevin Atkinson) |
| ENABLE (Enhanced North American Benchmark Lexicon) | `enable1.txt` | https://raw.githubusercontent.com/dolph/dictionary/233d25a56b9ac8bef906916ccf091a976995cce0/enable1.txt | Public domain |
| List of Dirty, Naughty, Obscene and Otherwise Bad Words (LDNOOBW), English | commit `5faf2ba` | https://raw.githubusercontent.com/LDNOOBW/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words/5faf2ba42d7b1c0977169ec3611df25a3c08eb13/en | CC BY 4.0 (used only to exclude words; not redistributed) |
| profane-words, zautumnz | commit `5640f4b` | https://raw.githubusercontent.com/zautumnz/profane-words/5640f4b87c2bc1f47996637c4670facaefefc1b6/words.json | WTFPL (used only to exclude bonus words; not redistributed) |
| profanity-list, dsojevic | commit `c279243` | https://raw.githubusercontent.com/dsojevic/profanity-list/c27924319aa9bd6f917e3782b4f4b6604a50b652/en.json | MIT (used only to exclude bonus words; not redistributed) |
| Wiktionary category listings | 2026-12-31 | https://en.wiktionary.org/wiki/Category:English_ethnic_slurs and the other categories named in `excluded-bonus-words.txt` | CC BY-SA 4.0 (the bonus candidates in them are listed in `excluded-bonus-words.txt`) |

SCOWL and AGID notice:

> Copyright 2000-2018 by Kevin Atkinson. Permission to use, copy, modify, distribute and sell these word lists, the associated scripts, the output created from the scripts, and its documentation for any purpose is hereby granted without fee, provided that the above copyright notice appears in all copies and that both that copyright notice and this permission notice appear in supporting documentation. Kevin Atkinson makes no representations about the suitability of this array for any purpose. It is provided "as is" without express or implied warranty.

12dicts lists were compiled by Alan Beale and released to the public domain, with a request for acknowledgment: thank you.

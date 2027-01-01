import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { isSortedAndUnique } from "../sorted";
import { containsBlockedStem } from "../words/bonus-word-exclusions";
import { formsOf } from "../words/word-forms";
import { parseWordList } from "../words/word-lists";
import { ANAGRAM_POOL_DIR, loadExcludedAnswers, loadSpellingPairs, loadWordLists } from "./load-word-lists";

const wordsDir = join(import.meta.dirname, "..", "..", "data", "words");
const { wordGuessAnswers, wordGuessGuesses, anagramDictionary, anagramBonusWords } = loadWordLists();
const readHandPickedWords = (fileName: string) =>
  parseWordList(readFileSync(join(wordsDir, fileName), "utf8")).filter((line) => !line.startsWith("#"));
const excluded = readHandPickedWords("excluded.txt");
const rescuedBonusWords = readHandPickedWords("anagram-rescued-bonus-words.txt");
const addedWords = readHandPickedWords("anagram-added-words.txt");
const promotedWords = readHandPickedWords("anagram-promoted-words.txt");

describe("word lists", () => {
  it("has a couple of thousand sorted, unique five-letter Guesswork answers", () => {
    expect(wordGuessAnswers.length).toBeGreaterThanOrEqual(2000);
    expect(wordGuessAnswers.length).toBeLessThanOrEqual(2500);
    expect(wordGuessAnswers.every((word) => /^[a-z]{5}$/.test(word))).toBe(true);
    expect(isSortedAndUnique(wordGuessAnswers)).toBe(true);
  });

  it("accepts every Guesswork answer as a guess, among many more words", () => {
    const guesses = new Set(wordGuessGuesses);
    expect(wordGuessAnswers.filter((answer) => !guesses.has(answer))).toEqual([]);
    expect(wordGuessGuesses.length).toBeGreaterThanOrEqual(10_000);
    expect(wordGuessGuesses.every((word) => /^[a-z]{5}$/.test(word))).toBe(true);
  });

  it("sorts the Guesswork guesses, one per line, so the Worker can binary-search the list without parsing it", () => {
    const sorted = [...new Set(wordGuessGuesses)];
    sorted.sort();
    expect(wordGuessGuesses).toEqual(sorted);
    expect(readFileSync(join(wordsDir, "word-guess-guesses.txt"), "utf8")).toBe(`${wordGuessGuesses.join("\n")}\n`);
  });

  it("has a Wordsmith dictionary of lowercase words with four or more letters", () => {
    expect(anagramDictionary.every((word) => /^[a-z]{4,}$/.test(word))).toBe(true);
  });

  it("leaves out excluded words", () => {
    const allWords = new Set([...wordGuessAnswers, ...wordGuessGuesses, ...anagramDictionary, ...anagramBonusWords]);
    expect(excluded.filter((word) => allWords.has(word))).toEqual([]);
  });

  it("leaves the answer-only exclusions out of the Guesswork answers but still accepts the 5-letter ones as guesses", () => {
    const answers = new Set(wordGuessAnswers);
    const guesses = new Set(wordGuessGuesses);
    const excludedAnswers = loadExcludedAnswers();
    expect(excludedAnswers.filter((word) => answers.has(word))).toEqual([]);
    expect(excludedAnswers.filter((word) => word.length === 5 && !guesses.has(word))).toEqual([]);
  });

  it("has no answer-only exclusion that blocks nothing: each is a Guesswork guess or has a form in the Wordsmith dictionary", () => {
    const guesses = new Set(wordGuessGuesses);
    const dictionary = new Set(anagramDictionary);
    const blocksNothing = loadExcludedAnswers().filter(
      (word) =>
        !guesses.has(word) &&
        !formsOf(word)
          .flatMap(formsOf)
          .some((form) => dictionary.has(form)),
    );
    expect(blocksNothing).toEqual([]);
  });

  it("has Wordsmith bonus words that the dictionary doesn't have", () => {
    const dictionary = new Set(anagramDictionary);
    expect(anagramBonusWords.every((word) => /^[a-z]{4,}$/.test(word) && !dictionary.has(word))).toBe(true);
    expect(isSortedAndUnique(anagramBonusWords)).toBe(true);
  });

  it("leaves every excluded word out of the bonus words in all its forms, and every word containing strong profanity, except the everyday words rescued by hand", () => {
    const rescued = new Set(rescuedBonusWords);
    const bonusWords = new Set(anagramBonusWords.filter((word) => !rescued.has(word)));
    const exclusions = [...excluded, ...readHandPickedWords("excluded-bonus-words.txt")];
    expect(exclusions.flatMap(formsOf).filter((form) => bonusWords.has(form))).toEqual([]);
    expect([...bonusWords].filter(containsBlockedStem)).toEqual([]);
  });

  it("accepts everyday words the bonus filters caught by accident as bonus words, rescuing none of the words never allowed anywhere", () => {
    const bonusWords = new Set(anagramBonusWords);
    const neverAllowed = new Set(excluded.flatMap(formsOf));
    expect(["nanny", "prep", "hippo", "tarot", "arctic"].filter((word) => !bonusWords.has(word))).toEqual([]);
    expect(rescuedBonusWords.filter((word) => !bonusWords.has(word))).toEqual([]);
    expect(rescuedBonusWords.filter((word) => neverAllowed.has(word))).toEqual([]);
  });

  it("spells the Guesswork answers the British way, and accepts British spellings in Wordsmith", () => {
    const answers = new Set(wordGuessAnswers);
    const dictionary = new Set(anagramDictionary);
    expect(["metre", "fibre", "litre", "odour", "mould"].filter((word) => !answers.has(word))).toEqual([]);
    expect(["meter", "fiber", "liter", "odor", "color"].filter((word) => answers.has(word))).toEqual([]);
    expect(
      ["colour", "colourful", "centre", "centimetre", "organise", "travelled", "licence", "grey", "tyre"].filter(
        (word) => !dictionary.has(word),
      ),
    ).toEqual([]);
    expect(["color", "center", "organize", "traveled", "gray", "tire"].filter((word) => !dictionary.has(word))).toEqual(
      [],
    );
  });

  it("pairs only spellings that are both in the Wordsmith dictionary", () => {
    const dictionary = new Set(anagramDictionary);
    const pairs = loadSpellingPairs();
    expect(pairs.filter(({ american, british }) => !dictionary.has(american) || !dictionary.has(british))).toEqual([]);
    expect(pairs).toContainEqual({ american: "color", british: "colour" });
  });

  it("adds everyday words ENABLE lacks, such as email, online and blog, to the Wordsmith dictionary", () => {
    const dictionary = new Set(anagramDictionary);
    expect(addedWords.filter((word) => !dictionary.has(word))).toEqual([]);
    expect(["email", "online", "blog"].filter((word) => !dictionary.has(word))).toEqual([]);
  });

  it("promotes the hand-picked common bonus words to the Wordsmith dictionary, so none is a bonus word any more", () => {
    const dictionary = new Set(anagramDictionary);
    const bonusWords = new Set(anagramBonusWords);
    expect(promotedWords.filter((word) => !dictionary.has(word) || bonusWords.has(word))).toEqual([]);
    expect(promotedWords).toEqual(expect.arrayContaining(["mini", "salsa", "stats", "condo", "tofu", "laptop"]));
  });

  it("scores no added or promoted word that is a form of an excluded word or contains strong profanity", () => {
    const exclusions = new Set([...excluded, ...readHandPickedWords("excluded-bonus-words.txt")].flatMap(formsOf));
    const offensive = [...addedWords, ...promotedWords].filter(
      (word) => exclusions.has(word) || containsBlockedStem(word),
    );
    expect(offensive).toEqual([]);
  });

  it("keeps each hand-picked Wordsmith list sorted with no repeats, and no word on two of them", () => {
    for (const words of [rescuedBonusWords, addedWords, promotedWords]) expect(isSortedAndUnique(words)).toBe(true);
    const all = [...rescuedBonusWords, ...addedWords, ...promotedWords];
    expect(new Set(all).size).toBe(all.length);
  });

  it("splits no word family between scoring and bonus words through the hand-picked lists", () => {
    const dictionary = new Set(anagramDictionary);
    const bonusWords = new Set(anagramBonusWords);
    const handPickedScoring = new Set([...addedWords, ...promotedWords]);
    const rescued = new Set(rescuedBonusWords);
    const isSplit = (scoring: string, bonus: string) =>
      dictionary.has(scoring) && bonusWords.has(bonus) && (handPickedScoring.has(scoring) || rescued.has(bonus));
    const splits = new Set(
      [...dictionary, ...bonusWords].flatMap((word) =>
        formsOf(word).flatMap((form) => {
          if (isSplit(word, form)) return [`${word}/${form}`];
          if (isSplit(form, word)) return [`${form}/${word}`];
          return [];
        }),
      ),
    );
    expect([...splits].filter((split) => !SPLIT_ON_PURPOSE.has(split)).toSorted()).toEqual([]);
  });

  it.each(Object.entries(REVIEWED_LEAKS))("leaves out the %s that reviews found in earlier bonus lists", (_, words) => {
    const bonusWords = new Set(anagramBonusWords);
    expect(words.filter((word) => bonusWords.has(word))).toEqual([]);
  });

  it("is small enough to bundle into the Worker", () => {
    const listFiles = ["word-guess-answers.txt", "word-guess-guesses.txt"].map((file) => join(wordsDir, file));
    const poolFiles = readdirSync(ANAGRAM_POOL_DIR).map((file) => join(ANAGRAM_POOL_DIR, file));
    const totalBytes = [...listFiles, ...poolFiles].reduce((sum, file) => sum + statSync(file).size, 0);
    expect(totalBytes).toBeLessThan(1_500_000);
  });
});

function wordsIn(text: string): string[] {
  return text.split(/\s+/).filter(Boolean);
}

/** Words that reviews found in earlier bonus lists, by kind or by round, so none can come back. */
const REVIEWED_LEAKS: Record<string, string[]> = {
  "forms of excluded words": wordsIn(`
    gypsies gypsyish hussies floozies buggeries gypped gypping gypper fagged fagging crapped crapper
    crappy anally smutty sissyish scrotal scrota mongols mongolism honkies wops japans sissified succubi
    groper crippler cloacae urethrae chippie druggy moggie diddler jiver stripteaser
  `),
  "slurs and near-slurs": wordsIn(`
    shmuck schmo dinge ofay shylock gringo greaser haole limey pommy poms paleface gimp gimpy redneck
    squaw redskin nancy zingaro mestee mustee nigrify nigrifying nigrified fuehrer fuhrer jewfish
    hooknose uppity nutter imbecilic conchie dipso harridan pouf pouffe
  `),
  "sexual and bodily words": wordsIn(`
    pederast catamite molester fellator shag shagged shagging clitoral horseshit cocksucker trull quean
    doxies pudendum pudenda priapic priapism wittol ruttish frotteur onanistic cumshaw maidenhead
    nymphet tribade eonism erogenous glandes panderer fetishistic tumescent flatus cowpat feculent
    keister upchuck paps mammary emesis menses egest areolae dejecta tampon gonococci gonococcal chancre
    cocotte
  `),
  "drug words": wordsIn(`
    hashish keef kief khat bhang toke toked tokes toking spliff spliffs opiumism hophead cannabis
    cocainize freebase mainline mainlining opioid narc nark opiate laudanum
  `),
  "proper nouns and trademarks": wordsIn(`
    panama madras jeep xerox dutch mongol derby german japan john cologne oxford
  `),
  "round 3's clear cases in the pool": wordsIn(`
    alvine anuria anurias areolar barbital bubs coca codeine duce effs embowel erective eucaine fecula
    feculae feticide filicide flayer fucus fucuses fylfot gassings gibbet gibbeted gibbeting griffe
    gumma gummas gummous gynandry hircine intromit kaif leeringly lientery looby losel lube lubes lunger
    lurdan maimer manics mattoid myiasis narceine nigher pennis perverter petter pogrom poppied pyoid
    pyosis rammish sanious sati seppuku spue spues stupe suttee suttees thuggee uremic uretic
  `),
  "round 3's doubtful words in the pool": wordsIn(`
    affaire arousal bris bwana candida coffle cosh coshes dagoba dags datura decidua doddery embosom
    emetine empale engorge fattish fico flay flays fleshly footsie frag fugs gammer gorcock gorily
    gynecic helluva hots houri imbrue inguinal inhalant intoxicant invaginating ipecac kaka knout knouts
    lascar libber milt milts nautch noma pash piddly pinup pinups regorge regorging rehab shiv shivs
    snotty tantric tickler torturous unbosom unbosoms uppish wedgie
  `),
  "round 3's words no pool puzzle used": wordsIn(`
    aciduria amorist amorists aperient areolate ataractics bacchanal bacchanals bacchant bacchants
    barbitals barracoon beldam beldams bloodbath blowsy blowzed blowzy bosomed bughouse burkes bushwa
    cadaver cadavers cangue cathartics charnel chloral colpitis crissum curiosa dallier dalliers
    decollate defiler defilers denazified detox detoxed detoxes diazepam diuresis dourine ecbolic
    empaled empales engorged engorgement engorges erethism exenterate feticides firewater flaccid
    flaccidly flagellant flagellate flagellated flayed flayers flaying fleshlier fleshliest floggings
    fornix fraenum frenulum frenum fucoid fucoids gammadion garderobe garrote garroted garroter
    garroters garrotes garroting gassier gassiest gassiness gibbets gingers gonadic groupie hayseed
    hayseeds headsman headsmen heathenish heathenize herpetic hookup hookups hotbox hotboxes imbrued
    imbrues imbruing immolate immolation immolator impaler inamorata inebriant inhalants invaginate
    invagination jugulate kamikaze kamikazes kavas keelhaul keelhauled keelhauls kurbash lapidate
    lapidated leacher libbers lubric magdalen manurial masher mashers masseuse masseuses mastitides
    meatus meatuses megadeath meperidine mescal mescals milted milter milting murderess murderesses
    murther musth narcosis nighest nonwhite noyade oeillade outcaste outcastes panzer panzers papaverine
    parricidal parricide phlegmy pismire pocky pogroms poisoner poisoners poisonings poxes prolapse
    prolapses pubescence pudency purulence purulent pussyfoot pussyfoots pustulant pustular pustule
    pustules racialism racialist racialistic racialists rakehell rapine ratbag ratbags ratfink regicide
    regicides rehab rehabbed rehabs ridgeling roadkill ruttiest salpinx scabrous schnook schnooks
    scourger scuzzier scuzziest scuzzy sheilas shootings shrewish shrewishness shrewishnesses sidepiece
    sjambok skatole slasher slashers slashings smutch smutches smutchy sniggle snottier snottiest
    snottily snottiness spewer spewers spittoon spittoons spued spuing stabber stabbers stabbings
    steroid steroids stillbirth stillbirths sullage suppurate suppurates tarted tarting temptress
    temptresses terroristic thebaine throttler throttlers thuggees thuggery torturously trysted uppishly
    uppishness uppishnesses uraemia uraemias uraemic uremia uremias urochrome urolith vaticide virilism
    viscera vivisect vivisected vivisects vomitory voodooism wallies wantonly wantonness wedgies
    whippings xenophobe yentas zonk zonked
  `),
  "round 4's words": wordsIn(`
    embrue nagger naggers kalian kalians assignation assignations goatish betel tricyclic tricyclics
    errhine salol lobeline bott luteal prepuberty grume mucoid erectly enwomb gats whipper whippers taws
    larrup goldarn jeez adamsite arsine arsines geisha panocha rearouse turpeth nervine anabolic purgers
    purgings chylous chymous croupous branks lashers metastases acariases ascariases atelectases
    stenoses zymoses epistaxes dialyses ptoses
  `),
};

/**
 * Pairs `formsOf` relates that aren't split on the lists by mistake: look-alikes that aren't one family ("dorm"/"dormer",
 * "test"/"testy") or a form too rare to promote ("gutsinesses"), and forms only a rescue lets in, which the filters keep
 * from scoring ("logos", a SCOWL proper name; "bluish", a form of "bluey" in `excluded-bonus-words.txt`).
 */
const SPLIT_ON_PURPOSE = new Set(
  wordsIn(`
    belled/belle belling/belle belly/belle brew/brewer brewery/brewer carve/carver chive/chivy crimp/crimper
    crimp/crimpers crimp/crimpy cyclical/cyclicals dorm/dormer dorm/dormers eastern/easterner elate/elater
    elate/elaters frat/frater grad/graders gutsiness/gutsinesses hype/hyper login/loginess login/loginesses
    millennial/millennialism mist/mister nonfat/nonfatal northern/northerner oldie/oldish sweetie/sweetish test/testy
    testified/testy testifies/testy testify/testy testifying/testy tracer/tracery wary/ware western/westerner
    white/whiting
    blue/bluish herd/herder logo/logos stoical/stoic
  `),
);

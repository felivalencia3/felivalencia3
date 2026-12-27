# Pendle

Pendle Hill, in Lancashire, means "hill hill hill". One people called it something like *penn*, "hill". The next took that for its name and added *hyll*. When that wore down to *Pendle*, a third lot added "Hill".

This makes islands where that happens by itself. Open **`pendle.html`** in a browser; it is one file and needs no server. (It asks Google Fonts for its lettering and falls back to your own fonts offline.)

![Sheet 82, the island of Lassen, with the history of the town of Steyo](screenshot.jpg)

- **Names**: click one to see its whole history as a drill core. Each letter is a thread, and a capped thread is a sound that was lost.
- **Meanings**: the same map in English. You get a lot of "Black Mountain Mountain Head".
- **Rocks**: why the hills are where they are, and why a "white" hill is on chalk.
- **Words**: how each district says "water", with the dialect lines between them.
- Drag the strip at the bottom to move through 3,000 years.

A sheet number always gives the same island. `#82` in the address opens sheet 82, and `#82-67` opens one name on it. Sheet 62 has a hill whose name is exactly "hill hill hill".

## How it works

1. **Ground** (`terrain.js`): tilted, folded beds of rock are lifted and cut by rivers, using the stream-power erosion law and Braun and Willett's 2013 solver.
2. **Languages** (`language.js`): three or four per island. Related ones start from one word-stock and go through different sound changes before they land.
3. **History** (`history.js`): peoples land in waves and name what they see from what is really there. Later arrivals keep, mishear, relabel or replace what they find. Each sound change starts in one town and spreads along the easy roads.
4. **Sound changes** (`laws.js`, `sca.js`): 112 rules in a small notation, such as `{p t k} > {b d g} / V _ V`. Click a change in a core to see a real case of it.
5. **Voice** (`voice.js`): a formant synthesizer, so every stage of a name can be heard.

## What is real and what isn't

- **Real:** each sound change is modelled on one that happened in an actual language, and each is tested against its example. So are the kinds of accident: repeated "hill"s, folk etymology, rivers named after towns named after the river.
- **Invented:** the peoples, the words, the odds and the dates. The rates were tuned until the results read well, not fitted to data.
- **Simplified:** peoples replace each other district by district, and nobody is bilingual. Grammar hardly exists. The laws are drawn from all over the world, so one language can collect a mix no real one has.
- **The voice is rough.** It was tuned with a speech recognizer, not by ear: the recognizer picked the right word for 30 of 40 English test words, where guessing would get 1.
- Random sounds sometimes spell slurs, so the speller swaps a letter in those it knows. The list is mostly English and will miss some.

## For tinkering

No dependencies; needs Node 22 or so.

```
npm start                       # serve the unbundled page on localhost:4173
npm test                        # 26 tests
npm run build                   # fold everything into pendle.html
npm run gazetteer -- 82 --all   # print an island's names as a dictionary
```

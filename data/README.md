# VinKey Data v0.2
Seven groups: 01-syllable, 02-lexicon, 03-context, 04-typing, 05-entity, 06-literal, 07-prediction. The runtime pack uses real UD-VTB train text plus 60 authored examples. Dev is held out; upstream baseline overlap is unknown. Data in 03-context/ud-vtb-*.jsonl, ngram-v2.json and the derived 02-lexicon, 01-syllable/corpus-syllables.jsonl and 04-typing/alias-seed.jsonl are CC BY-SA 4.0 (see licenses/ and manifests/). Source revision and attribution are in manifests/sources.json. The derived pack is separate from the Apache-2.0 code and baseline. Seed data is not independently reviewed; no claim of GOLD, 150K lexicon, 5M corpus, 98% or 100% accuracy. Original corpus rights are checked before adding sources. No personal user logs collected.

`npm run build:data` deterministically rebuilds the pack and derived lexicon; `npm run export-lexicon` generates full baseline syllable candidates and aliases to ignored build directory. `npm run benchmark` compares baseline and v0.2 on official dev (not independent of upstream baseline). Only train records accepted by compiler.

The runtime alias index is still built from the baseline vocabulary; new corpus-only candidates are exported for review and are not automatically admitted. `04-typing/spelling-seed.jsonl` and `05-entity/entities.jsonl` contain authored examples, not independently verified gold records. Personalization is deferred. The previous ChatGPT Library SOP/VTB-VCor material was consulted in planning; no full licensed VCor or 50K/500K corpus was recovered and imported.

## v0.2.1
See [Expansion data](expansion/README.md). The new N-gram pack and aliases are separate, with explicit source locks; the original v0.2 pack is unchanged. Names are suggestion-only, no full personal records. 

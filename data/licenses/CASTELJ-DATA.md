# Data licensing

This repository mixes code and data with different licenses. Code under
`scripts/` is MIT (see `LICENSE`). Data is licensed as follows:

| Item | License |
|------|---------|
| `data/corpus_manifest.csv`, `scripts/annotation/corpus_dedup_manifest.csv`, `scripts/annotation/dedup_canonical_numbers.json`, summary CSVs (`table1_frequencies.csv`, `kn_source_breakdown.csv`, `vh_period_profile.csv`), annotation vote files (`A1_claude.csv`, `A2_gpt4o_final.csv`, `A3_gemini.csv`) | **CC BY 4.0** — derived metadata and annotations created by the author. Attribution: cite the paper (see `README.md`). |
| `guideline/MIPVU_VN_Annotation_Guideline.md` | **CC BY 4.0** |
| `data/pd_texts/*_public_domain.txt` | **Public domain** (classical Vietnamese works, composed 1820 and 1741; transcription source: Vietnamese Wikisource, which adds no new rights to a faithful reproduction). Each file states this in its header. |
| `data/pd_texts/*_cc_by_sa_3.0.txt` | **CC BY-SA 3.0** — Vietnamese Wikiquote, **by Wikiquote contributors** (the page history at the URL in each file header is the author list). Each file header names the licence and links the deed. Redistributing these files onward requires keeping that notice and staying under CC BY-SA 3.0. |
| `data/concordance_all.csv` | Concordance lines quote short excerpts from copyrighted news and literary sources under fair use for scholarly research. Each line carries source metadata. Do not redistribute these excerpts outside a research context; the full texts remain the property of their copyright holders. |

The full text of copyrighted corpus documents is **not** included. Source URLs
in `data/corpus_manifest.csv` plus the scrapers in `scripts/corpus_build/`
allow the corpus to be rebuilt from the original sources for research purposes.

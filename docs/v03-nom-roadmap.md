# VinKey v0.3 + optional Hán-Nôm architecture (proposal, not implemented)
 
## Native v0.3 gates
1. Extract a deterministic incremental compose/commit/cancel core from current JS whole-string decode. Stable offsets, UTF-16 ↔ Unicode scalar boundaries, grapheme clusters; no destructive normalizer in IME.
2. Portable core Rust or C++ with C ABI, WASM adapter and golden parity against JS; Windows TSF text service and candidate UI, not keyboard logging. Implement ITfTextInputProcessor, ITfKeyEventSink, composition/edit sessions, candidate navigation, cancellation, undo, focus/context invalidation, secure-field/password handling and IME on/off. Prefer MS official TSF guidance: https://learn.microsoft.com/en-us/windows/apps/develop/input/input-method-editor-requirements .
3. SQLite per OS user, no cloud by default; retention, migration, bounded indexes, explicit user-confirmed learning, secure-context opt-out. Windows 10/11 x64 first, x86/ARM64 only after tests.
4. Offline model pack signature and versioning, installer/registration/uninstall rollback; code signing and threat model. Test Word, Notepad, Chromium/Edge, VS Code, Office, terminal, remote desktop, mixed scripts, DPI/accessibility. No global hook/clipboard injection as fallback without explicit review.
5. Benchmark by register, held-out real typos, word segmentation, latency end-to-end P95/P99, false correction, protected spans, keystroke savings. Freeze a benchmark before tuning. 5M corpus and 150K lexical entries remain data objectives, not v0.3 implementation claims.
 
## Optional Nom module (off by default)
Quốc ngữ input -> CVNSS4.0/SID lattice -> confirmed reading -> optional Nom candidate transducer -> user selection -> Unicode scalar sequence. Never use one-to-one assumption; keep original reading, glyph sequence, source, variant, sense and edition. Preserve mixed-script spans and non-BMP code points. NFC alone is not semantic variant normalization. No PUA remapping without explicit provenance. Never silently replace Quốc ngữ with Nôm. Separate Nom learning and packs. Lazy load, no fetch when off, checksum/signature, explicit UI toggle or dedicated command; Escape cancels. Distinguish transliteration and semantic translation; no automatic translation in core typing.
 
Sources to evaluate (no dictionary files imported in v0.2.2):
- nomnaviet/rime-nom-viet pinned b6b073a1f3aa2e1603d84e6472aea92ba9b1a6a6, MIT repo; verify upstream dictionary rights separately, README claims 130K+ entries and 74K compounds, includes Telex, bare input, frequency ranking. https://github.com/nomnaviet/rime-nom-viet
- https://github.com/nomnaviet/soan-nom native reference; https://pypi.org/project/pyhannom/ (code MIT, data provenance/terms separately).
- Unicode Unihan kVietnamese, kIRG_VSource, code points and source metadata: https://www.unicode.org/reports/tr38/ ; IRGN2673 Vietnamese Hán-Nôm normalization guidelines https://www.unicode.org/irg/docs/n2673-VNNormalizationGuidelines.pdf . Use canonical glyph/variant relations without rewriting original.
- https://www.nomfoundation.org/nom-tools/Nom-Lookup-Tool and NomNaTong font; verify license and glyph coverage per release.
- HCMUS CLC Kim Hán Nôm reports 750K parallel Hán-Nôm–Quốc ngữ sentence pairs; availability and rights for local reuse not established: https://en.hcmus.edu.vn/ai-unlocks-han-nom-heritage-opening-the-door-to-a-millennium-of-knowledge-for-wider-public-access/
 
Nom acceptance gates (targets, not measured): all admitted Unicode scalars valid and roundtrip to exact glyph sequence; 100% disabled-mode output parity and zero Nom pack requests; mixed-script preservation, supplementary plane and variation selector handling; reading→glyph Top-1/Top-5 by sense/edition, character error rate and candidate latency; human specialist review; split by work/edition, never mix same work's train/test. No claim of unique reversibility from pronunciation alone.

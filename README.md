# VinKey 0.2.2 — Personalized Intelligence

VinKey là Studio nhập liệu tiếng Việt cục bộ. Gõ không dấu theo câu/cụm/đoạn; nếu đủ căn cứ thì khôi phục dấu. Telex/VNI chỉ là đường sửa khi khóa không dấu không khớp (hoặc chế độ gợi ý nâng cao). Bigram Viterbi v0.1 là baseline; v0.2 bổ sung bằng chứng N-gram 3–5 và beam search có giới hạn 32 trạng thái. Dữ liệu thật: 1.400 câu train UD-VTB và 60 câu seed; 1.448 câu sau khử trùng, 21.944 lượt âm tiết theo tokenizer chữ cái. 942 trigram, 362 fourgram, 157 fivegram giữ lại. Chế độ thận trọng đề xuất thay vì tự ghi đè khi tầng N-gram đổi lựa chọn.

## Dùng ngay

- Trang dự kiến: https://xulytiengviet.github.io/vinkey/ (cần bật Pages từ main/root).
- Chạy local: `python -m http.server 8000` tại root rồi mở http://localhost:8000. Hoặc bất kỳ static server nào. Chrome/Edge/Firefox mới có Web Worker, DecompressionStream và Web Crypto.
- Gõ `toi yeu tieng Viet`, `toi hoc tieengs vie6t5`; không cần chuyển chế độ. Chọn ứng viên nếu chưa đúng.
- Tên riêng: `~Wylg ~Dair ~Logp` → Nguyễn Đại Long. Dấu ~ là chỉ định CVNSS4.0, không phải một quy tắc của CVNSS4.0.
- Chữ viết tắt/tiếng Anh/ASCII: dùng `=AI`, `=ban` hoặc backtick để khóa nguyên văn. Tự bảo vệ URL, email, định danh và một tập từ tiếng Anh; không suy diễn mọi chữ ASCII thành CVNSS4.0.
- Chấp nhận kết quả và gõ tiếp; chọn đề xuất tiếp theo hoặc hoàn thành từ. Không gửi văn bản qua mạng, không lưu lịch sử.

## Core
`vinkey-core.js`: multi-alias index Unicode / không dấu / Telex / VNI, chỉ mục xóa một ký tự cho lỗi đánh máy, Viterbi có chi phí và biên điểm hai đường đi. Sửa từ hợp lệ khác chính tả chỉ là gợi ý, không tự ghi đè. CVNSS4.0 dùng toàn bộ candidate API của converter v5.0.0 Audit-Safe, kiểm tra round-trip; không mất ứng viên do ưu tiên canonical. `worker.js`: nạp mô hình 956.688 byte có SHA-256, xử lý cục bộ. `restorer-core.js`: lấy nguyên văn từ chukhongdau. Dữ liệu 13.563 unigrams / 224.993 bigrams (Underthesea).

## Kiểm thử
`node test.cjs` (Node 22+). Các ví dụ ngữ cảnh in ra để xem xét, không phải chứng minh độ chính xác corpus. `converter.js` khớp blob của tệp người dùng cung cấp: 1d9d336bf19d8aa59807761cf02f99f35718748e.

## Giới hạn
Preview, chưa phải bộ gõ Windows TSF/IBus; chưa benchmark độc lập; dev UD-VTB dùng để đo pilot, có thể trùng corpus baseline, chưa xử lý đầy đủ mọi thứ tự nhập Telex/VNI, lỗi sửa còn giới hạn một phép chỉnh sửa, dự đoán tối đa 4 âm tiết khi có bằng chứng N-gram, fallback bigram. Tên riêng không dấu và từ Anh/Việt đồng hình cần người dùng xác nhận; khoảng điểm không phải xác suất đã hiệu chuẩn. Không hứa luôn nhận diện đúng. Tài liệu nguồn mô hình xem SOURCES.md. Hai ZIP bon-sublime và vietnamese-keyboard/v7 chỉ tham khảo ý tưởng: bảo vệ tiếng Anh, dự đoán theo ngữ cảnh, danh sách ứng viên; không phân phối mã hoặc dữ liệu từ ZIP. Converter do người dùng cung cấp được giữ nguyên, quyền sử dụng/phân phối cần xác nhận riêng.

## Data v0.2
[7 nhóm dữ liệu, nguồn và giấy phép](data/README.md). `npm run build:data` tái lập mô hình; `npm run export-lexicon` xuất toàn bộ ứng viên baseline; `npm run benchmark` đo dev. Chọn 1–5 gram hoặc baseline trực tiếp ở Studio. N-gram là bằng chứng điểm cộng trên LM cũ, chưa phải Modified Kneser–Ney huấn luyện quy mô lớn. Tập lỗi, tên riêng và guard là seed, không phải GOLD. Chưa triển khai cá nhân hóa lâu dài, 5M câu, 150K từ, 100K lỗi thật. Không thu thập văn bản cá nhân.

### Pilot benchmark and performance gate
[First measured result](data/manifests/benchmark-pilot.json): 1,118 dev sentences, 90.30% letter-token accuracy, 20.30% sentence accuracy for both variants; no improvement observed. A folded-key evidence gate skips the high-order beam if no retained 3–5 gram can alter the baseline spelling. A controlled regression demonstrates actual higher-order reranking. The gate is an optimization, not proof of improved language quality. See latest CI for post-gate timings.

Post-gate CI: [successful job and benchmark](https://github.com/xulytiengviet/vinkey/actions/runs/47727298831). v0.2 P95 1.41 ms, baseline 1.61 ms in this run (hosted Ubuntu, not a Windows typing latency guarantee). Both retain 90.30% letter-token and 20.30% sentence accuracy; zero higher-order automatic changes on dev. Controlled 5-gram fixture and worker integration passed. See benchmark manifest for both runs.

## v0.2.1 Data Expansion
22 pinned input files: 18 React docs (16 train, 2 validation), 2 public-domain literary files, 2 name-component lists. 4,066 new deduplicated train segments/38,374 letter units, 77 held-out segments before filtering. Expanded counts [3486,6601,2416,995,452]; 2,540 verified candidate aliases (not GOLD) and 444 one-word name components. Runtime order=6 enables expanded context and review-only aliases; order=5 retains v0.2 and order=2 bigram. MIT Gao Fold/mill.Key adapted for data matching (no display text rewriting). Minhqnd archive catalog only: no blanket license and missing provenance. Gao 300B target not a published corpus. `npm run verify:expansion` verifies source Git blobs and regenerates all outputs byte-for-byte; `npm run build:expansion` rebuilds them; `npm run benchmark:expansion` runs separate UD/React comparisons. See data/expansion/README.md for licensing and limits. Expansion preview, not 100% language accuracy.

### Acceptance v0.2.1
[CI 47730104633](https://github.com/xulytiengviet/vinkey/actions/runs/47730104633) passed. 22/22 pinned input hashes, 8/8 byte-identical generated files, 2540/2540 admitted aliases verified. UD dev unchanged 90.30%; React held-out 94.78% → 94.82% (one extra letter token), 77 segments. P95 React rises from 1.89 to 12.41 ms. The expansion profile is preview; choose v0.2 Pilot for lower latency. Results in data/expansion/benchmark-v021.json. New local-only intake can check rights metadata and SHA-256 before producing candidate JSONL; it cannot establish rights or PII safety on its own.

## v0.2.2 Personalization
Opt-in browser-local IndexedDB (default/work/research profiles); explicit candidate clicks and accepted next-phrase suggestions only. Personal aliases and snippets require a click; ranking never rewrites the baseline output. Eight authored seed domain packs (71 terms). Counts bounded to 1,500 per table, 90-day decay at ranking, no full typing history. JSON export/import (import disables learning), per-entry delete, forget and reset. Structured identifier screening is heuristic, not complete PII detection. No cloud sync, encryption at rest or OS-wide password-field detection. Personal replay benchmark is synthetic and does not establish general accuracy. v0.2.2 is Preview.

[Native v0.3 and optional Hán-Nôm roadmap](docs/v03-nom-roadmap.md). Browser integration test: npm run test:browser (Chrome/Chromium required). 

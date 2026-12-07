# VinKey 0.1 — Accentless-first Vietnamese Input Engine

VinKey là Studio nhập liệu tiếng Việt cục bộ. Gõ không dấu theo câu/cụm/đoạn; nếu đủ căn cứ thì khôi phục dấu. Telex/VNI chỉ là đường sửa khi khóa không dấu không khớp (hoặc chế độ gợi ý nâng cao). Một mô hình bigram có trọng số và Viterbi dùng chung cho mọi ứng viên. Danh sách cụm từ biên soạn nhỏ (25 cụm) bổ sung ưu tiên theo ngữ cảnh dài hơn; không phải mô hình trigram huấn luyện.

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
Preview, chưa phải bộ gõ Windows TSF/IBus; chưa benchmark độc lập, chưa xử lý đầy đủ mọi thứ tự nhập Telex/VNI, lỗi sửa còn giới hạn một phép chỉnh sửa, dự đoán tối đa 2 âm tiết theo bigram. Tên riêng không dấu và từ Anh/Việt đồng hình cần người dùng xác nhận; khoảng điểm không phải xác suất đã hiệu chuẩn. Không hứa luôn nhận diện đúng. Tài liệu nguồn mô hình xem SOURCES.md. Hai ZIP bon-sublime và vietnamese-keyboard/v7 chỉ tham khảo ý tưởng: bảo vệ tiếng Anh, dự đoán theo ngữ cảnh, danh sách ứng viên; không phân phối mã hoặc dữ liệu từ ZIP. Converter do người dùng cung cấp được giữ nguyên, quyền sử dụng/phân phối cần xác nhận riêng.

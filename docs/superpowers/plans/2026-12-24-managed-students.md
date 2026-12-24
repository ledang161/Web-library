# Managed students implementation plan

**Goal:** 100 sinh viên mô phỏng và tài khoản liên kết, chỉ sinh viên trong danh sách hoạt động được đăng nhập; bỏ đăng ký công khai.
**Architecture:** Thêm students/student_accounts, tận dụng users và session hiện có. Kiểm tra liên kết phía server lúc đăng nhập, mỗi request và trong transaction tạo phiếu. Giữ chính sách các nhóm khác.
**Tech Stack:** Express CommonJS, MySQL, HTML/CSS/JS, scrypt, Playwright.
**Spec:** Yêu cầu trực tiếp của chủ dự án trong chat; AGENTS.md và docs/BUSINESS_RULES.md.

## Constraints and execution
Một agent chính tự triển khai tuần tự ngay theo ủy quyền, không chờ duyệt kế hoạch, không commit/push/deploy. Không sửa database chính, output/ hoặc report-work/. File mật khẩu/backup nằm ngoài repository. Chỉ sửa schema demo sau backup và phục hồi đối chiếu. Không tạo hộp thư thật. Email dùng đúng @phenika.edu.vn.

## Review focus
- Sinh viên mất hồ sơ/liên kết hoặc bị khóa giữa phiên: fail closed, phiên bị thu hồi.
- Bạn đọc faculty/researcher/other và Admin/CBTV không bị chặn bởi danh sách sinh viên.
- Seed lặp/đồng thời không đổi mật khẩu, thẻ hoặc hồ sơ đã chỉnh sửa; xung đột tạo lại MSSV.
- Lỗi xuất file riêng/rollback không làm mất thông tin đăng nhập đã bàn giao.
- Kiểm soát danh sách không thay thế thẻ, quota, kho; không cho sinh viên đổi liên kết/nhóm.

## Task 1 — schema and identity rules
Files: db/schema.sql, db/migrations/004_managed_students.sql, scripts/migrate.js, lib/student-identity.js, test/students.test.js.
- [x] Test RED: chuẩn hóa Nguyễn Văn An/Đặng; MSSV giữ 0, email chính xác, UNIQUE/FK/check constraints; migration lặp.
- [x] Implement additive schema + reusable identity functions; verify GREEN on fresh MySQL.

## Task 2 — login, request guards, remove signup
Files: app.js, lib/student-access.js, lib/library-service.js, views/index.html, public/js/script.js, test/helpers/accounts.js, tests using registration.
- [x] Test RED: removed signup 404/no inserts; unlinked/disabled student login denied; stale session denied; reader privileges; nonstudent/admin/staff remain working.
- [x] Implement server guards, remove public signup code/UI, provision test fixtures directly in MySQL only.
- [x] Verify API and Chromium circulation regression.

## Task 3 — safe demo seed and delivery
Files: scripts/seed-students.js, scripts/prepare-student-demo.js, package.json, test/students.test.js.
- [x] Test RED: 100 students/links, exact formula, scrypt, all 100 HTTP logins, repeat/concurrency/rollback preserves edits/passwords; BOM CSV has no password.
- [x] Implement demo-only seed + private credential journal/export, explicit DB guard. Backup existing demo and restore/hash-compare before DDL; compare primary fingerprints read-only.
- [x] Run on existing demo only, verify all accounts and serve loopback preview with explicit demo configuration.

## Task 4 — docs and complete verification
Files: README.md, docs/api.md, docs/STUDENT_DEMO.md, docs/verification.md, docs/TIEN_DO.md.
- [x] Run npm test (sequential isolated MySQL + Chromium), review diff and secrets paths.
- [x] Report verified counts, DB, URL, files and private handoff paths. Leave changes uncommitted.

## Progress / rulings
Git clean at start on codex/modern-library-ui. Existing isolated demo discovered: uniborrow_test_demo_1797946948915. Primary uniborrow is read-only throughout this task. User execution and one-agent requirements override skill handoff, commit and delegated review suggestions; self-review only.

Task 1–3 complete: test RED (UI registration still present, identity module absent), then GREEN; MySQL UNIQUE/FK/CHECK + rollback + repeat/concurrency + HTTP100 + stale sessions + Chromium tested. Demo backed up/restored before migration, original demo records and primary fingerprints preserved.
Ruling: request submission remains possible before stock assignment, because the settled policy enforces stock on find/checkout. Corrected the new test's initial assumption instead of changing circulation policy.
User asked for direct sequential execution; no approval gate, subagents, commits or worktree switching were added.

Task 4 complete: final npm test 26/26, 84 Chromium layout cases, zero skip/fail; 100 actual demo HTTP logins; live localhost:3002 login/logout verified. Final self-review: missing-profile access bug reproduced RED, fixed by requiring a profile, then complete suite GREEN. Original demo rows preserved and main database still16 tables/4 users; seed rerun inserted0/skipped100. Git diff --check clean; no actual demo passwords among Git candidates. Changes remain uncommitted.

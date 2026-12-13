"use strict";
function reportTable(root, headers, rows) {
  root.append(UB.el('p', 'Bảng có nhiều cột. Trên màn hình nhỏ, cuộn ngang để xem đầy đủ.', 'report-scroll-hint'));
  const table = UB.el("table");
  const head = UB.el("thead"),
    tr = UB.el("tr");
  for (const h of headers) {
    const th = UB.el('th', h);
    th.scope = 'col';
    tr.append(th);
  }
  head.append(tr);
  table.append(head);
  const body = UB.el("tbody");
  for (const row of rows) {
    const tr = UB.el("tr");
    for (const cell of row)
      tr.append(UB.el("td", cell == null ? "" : String(cell)));
    body.append(tr);
  }
  table.append(body);
  root.append(table);
}
document.getElementById("previewReport").onclick = (e) =>
  UB.busy(e.target, async () => {
    const form = document.getElementById("reportForm").value,
      id = Number(document.getElementById("reportId").value),
      unit = document.getElementById("reportUnit").value.trim().toLowerCase();
    const root = document.getElementById("printArea");
    root.hidden = false;
    root.replaceChildren(
      UB.el("p", form.replace("BM", "BM.") + ".QT.03.TV.DV"),
      UB.el("h2", "THƯ VIỆN · UNIBORROW"),
      UB.el("p", "Ngày lập: " + UB.date(UB.session.today)),
    );
    if (form === "BM01") {
      const r = await UB.api("/api/requests/" + id);
      root.append(
        UB.el("h2", "PHIẾU YÊU CẦU CUNG CẤP TÀI LIỆU"),
        UB.el(
          "p",
          `Mã phiếu ${r.id} · ${r.source === "counter" ? "Tại quầy" : "Trực tuyến"}`,
        ),
        UB.el(
          "p",
          `Họ tên: ${r.reader_name} · Mã: ${r.reader_code || ""} · ${r.email}`,
        ),
        UB.el(
          "p",
          `Đơn vị: ${r.unit || ""} · Lớp: ${r.class_name || ""} · Nhóm: ${UI.groups[r.reader_type] || ""} · Điện thoại: ${r.phone || ""}`,
        ),
      );
      reportTable(
        root,
        ["Nhan đề", "Tác giả", "ISBN", "NXB", "Năm", "ĐKCB", "Cutter", "DDC"],
        r.items.map((i) => [
          i.title,
          i.author,
          i.isbn,
          i.publisher,
          i.publication_year,
          i.accession,
          i.cutter,
          i.ddc,
        ]),
      );
      for (const line of [
        "Tên tạp chí/kỷ yếu (nếu áp dụng): __________________",
        "Trang yêu cầu / Tập / Số / Tháng: __________________",
        "Điện thoại / giấy tờ cá nhân (chỉ khi cần tại quầy): __________________",
        "Dạng tài liệu: Sách vật lý. Hình thức nhận: Trực tiếp tại thư viện.",
        "Cam kết: sử dụng đúng nội quy, phục vụ học tập và nghiên cứu, tuân thủ bản quyền.",
        "Ghi chú: " + (r.note || ""),
        "Ngày yêu cầu: " + String(r.created_at).slice(0, 10),
        "Ký tên bạn đọc: __________________",
        "Phần CBTV: Phòng/Bộ phận ______ Mã/Tên dịch vụ ______",
        "Phí/Tổng/Bằng chữ: Không áp dụng trong UniBorrow.",
        "Ngày hoàn thành ______ Người thực hiện ______",
      ])
        root.append(UB.el("p", line));
    } else if (form === "BM02") {
      root.append(UB.el("h2", "SỔ MƯỢN – TRẢ TÀI LIỆU"));
      reportTable(
        root,
        [
          "Họ tên/Mã",
          "Ngày mượn",
          "Tên sách",
          "NXB",
          "Năm XB",
          "ĐKCB",
          "SL",
          "Hạn trả",
          "Ngày thu hồi",
          "Ký nhận",
          "CBTV ký trả",
        ],
        state.loans.map((l) => [
          l.reader_name + " / " + (l.reader_code || ""),
          l.checkout_date,
          l.title,
          l.publisher,
          l.publication_year,
          l.accession,
          1,
          l.due_date || "Vô hạn",
          l.closed_at ? String(l.closed_at) : "",
          "",
          "",
        ]),
      );
    } else if (form === "BM03") {
      root.append(UB.el("h2", "NỘI QUY MƯỢN TÀI LIỆU"));
      root.append(document.getElementById("policyText").cloneNode(true));
    } else if (form === "BM04") {
      root.append(
        UB.el("h2", "DANH SÁCH BẠN ĐỌC MƯỢN TÀI LIỆU QUÁ HẠN"),
        UB.el("p", "Kính gửi Khoa/Tổ/Bộ môn: " + unit),
      );
      const overdue = (await UB.api("/api/overdue")).filter(
        (l) =>
          !unit ||
          [l.unit, l.class_name].join(" ").toLowerCase().includes(unit),
      );
      reportTable(
        root,
        [
          "STT",
          "Họ và tên",
          "Lớp/đơn vị",
          "Tên tài liệu",
          "Số ĐKCB",
          "Số ngày quá hạn",
          "Ghi chú",
        ],
        overdue.map((l, i) => [
          i + 1,
          l.reader_name,
          [l.class_name, l.unit].filter(Boolean).join(" / "),
          l.title,
          l.accession,
          Math.floor(
            (Date.parse(UB.session.today) - Date.parse(l.due_date)) / 86400000,
          ),
          "",
        ]),
      );
      root.append(
        UB.el(
          "p",
          "Kính đề nghị đơn vị thông báo đến bạn đọc và hoàn trả tài liệu chậm nhất 03 ngày kể từ ngày thông báo.",
        ),
      );
    } else {
      const n = state.notices.find((n) => n.id === id);
      if (!n) throw Error("Nhập mã thông báo đã phát hành.");
      root.append(
        UB.el("h2", "THÔNG BÁO V/v trả sách quá hạn"),
        UB.el("p", n.body),
        UB.el("p", "Hạn phản hồi: " + UB.date(n.due_response)),
      );
      const rows =
        typeof n.snapshot === "string" ? JSON.parse(n.snapshot) : n.snapshot;
      reportTable(
        root,
        ["Bạn đọc", "Tài liệu", "ĐKCB", "Hạn gốc"],
        rows.map((l) => [l.reader_name, l.title, l.accession, l.due_date]),
      );
      root.append(
        UB.el(
          "p",
          "Đề nghị bạn đọc liên hệ cán bộ thư viện để hoàn tất thủ tục.",
        ),
      );
    }
    root.append(
      UB.el("p", "Người lập / Cán bộ thư viện / Người ký: __________________"),
    );
    root.scrollIntoView({ block: "start" });
  });
document.getElementById("printReport").onclick = () => {
  if (document.getElementById("printArea").hidden) {
    UB.message("Chọn xem biểu mẫu trước khi in.", true);
    return;
  }
  window.print();
};

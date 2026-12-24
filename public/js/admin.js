"use strict";
const state = {};
let user;
const fields = [
  ["code", "Mã tài liệu", "text", null, true],
  ["title", "Nhan đề", "text", null, true],
  ["author", "Tác giả", "text", null, true],
  ["category", "Nhóm chính sách", "select", UI.categories, true],
  ["isbn", "ISBN"],
  ["issn", "ISSN"],
  ["keywords", "Từ khóa"],
  ["publisher", "Nhà xuất bản"],
  ["publication_place", "Nơi xuất bản"],
  ["publication_year", "Năm xuất bản", "number"],
  ["language", "Ngôn ngữ"],
  ["format", "Kiểu tài liệu"],
  ["ddc", "Phân loại DDC"],
  ["cutter", "Chỉ số Cutter"],
  ["course_code", "Mã học phần"],
  ["description", "Mô tả", "textarea"],
  ["active", "Cho phép lưu thông", "checkbox"],
];
function editDocument(d) {
  let savedId = d?.id;
  UI.form(
    d ? "Sửa tài liệu" : "Thêm tài liệu",
    [
      ...fields,
      ["cover_upload", "Ảnh bìa (không bắt buộc, tối đa 5 MB)", "file"],
      ["cover_source", "Nguồn / quyền sử dụng ảnh"],
      ["cover_alt", "Nội dung thay thế ảnh"],
      [
        "cover_kind",
        "Loại ảnh",
        "select",
        { official: "Ảnh bìa chính xác", illustration: "Ảnh minh họa" },
      ],
      [
        "cover_rights",
        "Tôi có quyền sử dụng ảnh và đã chọn đúng loại ảnh",
        "checkbox",
      ],
    ],
    async (b) => {
      if (b.cover_upload && (!b.cover_rights || !b.cover_source?.trim()))
        throw Error("Cần ghi nguồn và xác nhận quyền sử dụng ảnh.");
      if (b.cover_upload?.size > 5 * 1024 * 1024)
        throw Error("Ảnh bìa tối đa 5 MB.");
      const result = await UB.api(
        "/api/documents" + (savedId ? "/" + savedId : ""),
        savedId ? "PATCH" : "POST",
        b,
      );
      savedId ||= result.id;
      if (b.cover_upload) {
        try {
          await UI.uploadCover(
            savedId,
            b.cover_upload,
            b.cover_source,
            b.cover_alt,
            b.cover_kind,
          );
        } catch (e) {
          throw Error(
            "Thông tin tài liệu đã lưu; ảnh bìa chưa lưu. " + e.message,
          );
        }
      }
      await load();
    },
    d || {
      category: "textbook",
      language: "Tiếng Việt",
      format: "Sách",
      active: true,
    },
  );
}
function catalog() {
  UI.catalog(true, {
    refresh: load,
    buttons(card, d) {
      card.append(
        UB.button("Sửa tài liệu", () => editDocument(d), "secondary"),
      );
      if (d.active)
        card.append(
          UB.button(
            "Ngừng cho mượn",
            () =>
              UI.confirm("Ngừng cho mượn, giữ toàn bộ lịch sử?", async () => {
                await UB.api("/api/documents/" + d.id, "DELETE");
                await load();
              }),
            "danger",
          ),
        );
    },
  });
}
function readers() {
  const search =
    document.getElementById("readerSearch")?.value.toLowerCase() || "";
  UI.list(
    "readers",
    state.readers.filter((r) =>
      [r.name, r.email, r.reader_code, r.card_code]
        .join(" ")
        .toLowerCase()
        .includes(search),
    ),
    (r) => {
      const card = UI.card(r.name, [
        r.email,
        r.role === "reader"
          ? `${UI.groups[r.reader_type]} · ${r.verified ? "Đã xác minh" : "Chưa xác minh"} · ${r.reader_code || "Chưa có mã"}`
          : r.role,
        r.card_code
          ? `Thẻ ${r.card_code} · ${r.card_status === "active" ? "Hoạt động" : "Khóa"}`
          : "Chưa có thẻ",
      ]);
      if (r.role === "reader")
        card.append(
          UB.button("Xác minh bạn đọc", () =>
            UI.form(
              "Hồ sơ và thẻ",
              [
                ["reader_code", "Mã bạn đọc", "text", null, true],
                ["reader_type", "Nhóm bạn đọc", "select", UI.groups],
                ["verified", "Đã xác minh nhóm", "checkbox"],
                ["unit", "Đơn vị"],
                ["class_name", "Lớp"],
                ["phone", "Điện thoại"],
                ["subject", "Bộ môn giảng dạy"],
                ["card_code", "Mã thẻ", "text", null, true],
                ["valid_from", "Ngày hiệu lực", "date", null, true],
                ["valid_until", "Ngày hết hạn", "date", null, true],
                [
                  "card_status",
                  "Trạng thái thẻ",
                  "select",
                  { active: "Hoạt động", blocked: "Khóa" },
                ],
              ],
              async (b) => {
                const card = {
                  code: b.card_code,
                  valid_from: b.valid_from,
                  valid_until: b.valid_until,
                  status: b.card_status,
                };
                await UB.api("/api/readers/" + r.id, "PATCH", { ...b, card });
                await load();
              },
              {
                ...r,
                reader_type: r.reader_type || "student",
                valid_from: r.valid_from || UB.session.today,
                valid_until: r.valid_until || "",
                card_status: r.card_status || "active",
              },
            ),
          ),
        );
      if (user.role === "admin" && r.role !== "admin")
        card.append(
          UB.button(
            r.role === "reader" ? "Cấp quyền CBTV" : "Thu quyền CBTV",
            () =>
              UI.confirm(
                "Thay đổi quyền? Phiên của tài khoản này sẽ kết thúc.",
                async () => {
                  await UB.api("/api/users/" + r.id + "/role", "PATCH", {
                    role: r.role === "reader" ? "librarian" : "reader",
                  });
                  await load();
                },
              ),
            "secondary",
          ),
        );
      return card;
    },
  );
}
function requests() {
  UI.list(
    "requests",
    state.requests.filter(
      (r) =>
        (!document.getElementById("requestStatus").value ||
          r.status === document.getElementById("requestStatus").value) &&
        JSON.stringify([
          r.id,
          r.reader_name,
          r.email,
          r.items.map((i) => i.title),
        ])
          .toLowerCase()
          .includes(
            document.getElementById("requestSearch").value.toLowerCase(),
          ),
    ),
    (r) => {
      const card = UI.requestCard(r);
      if (["pending", "approved"].includes(r.status))
        card.append(
          UB.button("Tìm và xác nhận bản", async () => {
            const fields = [],
              initial = {};
            for (const i of r.items) {
              const d = await UB.api("/api/documents/" + i.document_id);
              const options = { "": "Chọn bản vật lý" };
              for (const cp of d.copies.filter((x) =>
                ["available", "reserved"].includes(x.status),
              ))
                options[cp.id] =
                  `${cp.accession} · ${cp.location} · ${UI.labels[cp.status]}`;
              fields.push(
                [
                  "copy_" + i.id,
                  i.title + " · Dòng #" + i.id,
                  "select",
                  options,
                  true,
                ],
                ["subject_" + i.id, "Thuộc bộ môn · Dòng #" + i.id, "checkbox"],
              );
              initial["copy_" + i.id] = i.copy_id || "";
              initial["subject_" + i.id] = Boolean(i.in_subject);
            }
            UI.form(
              "Tìm kho và xác nhận",
              fields,
              async (b) => {
                await UB.api("/api/requests/" + r.id + "/find", "PATCH", {
                  assignments: r.items.map((i) => ({
                    item_id: i.id,
                    copy_id: Number(b["copy_" + i.id]),
                    in_subject: b["subject_" + i.id],
                  })),
                });
                await load();
              },
              initial,
            );
          }),
        );
      if (r.status === "pending") {
        for (const [label, status] of [
          ["Duyệt", "approved"],
          ["Từ chối", "rejected"],
        ])
          card.append(
            UB.button(
              label,
              () =>
                UI.confirm(label + " phiếu #" + r.id + "?", async () => {
                  await UB.api("/api/requests/" + r.id + "/status", "PATCH", {
                    status,
                  });
                  await load();
                }),
              status === "rejected" ? "danger" : "",
            ),
          );
      }
      if (r.status === "approved")
        card.append(
          UB.button("Cho mượn", () =>
            UI.form(
              "Hoàn tất cho mượn",
              [
                [
                  "card_presented",
                  "Đã xuất trình và kiểm tra thẻ",
                  "checkbox",
                  null,
                  true,
                ],
                [
                  "received_confirmed",
                  "Bạn đọc đã kiểm nhận sách và nhận lại thẻ",
                  "checkbox",
                  null,
                  true,
                ],
              ],
              async (b) => {
                await UB.api("/api/requests/" + r.id + "/checkout", "POST", b);
                await load();
              },
            ),
          ),
        );
      return card;
    },
  );
}
function loans() {
  UI.list(
    "loans",
    state.loans.filter(
      (l) => !document.getElementById("overdueOnly").checked || l.overdue,
    ),
    (l) => {
      const card = UI.loanCard(l);
      if (l.state === "borrowed") {
        card.append(
          UB.button("Tiếp nhận trả", () =>
            UI.confirm("Đã nhận bản tài liệu tại quầy?", async () => {
              await UB.api("/api/loans/" + l.id + "/receive", "POST", {});
              await load();
            }),
          ),
        );
        card.append(
          UB.button(
            "Ghi nhận mất",
            () =>
              UI.form(
                "Ghi nhận tài liệu mất",
                [["note", "Nội dung sự việc", "textarea", null, true]],
                async (b) => {
                  await UB.api("/api/loans/" + l.id + "/incident", "POST", {
                    ...b,
                    kind: "lost",
                  });
                  await load();
                },
              ),
            "danger",
          ),
        );
      }
      if (l.state === "received") {
        card.append(
          UB.button("Thu hồi bình thường", () =>
            UI.confirm(
              "Đã kiểm tra tài liệu bình thường? Sau thu hồi bản chờ xếp giá.",
              async () => {
                await UB.api("/api/loans/" + l.id + "/inspect", "POST", {
                  condition: "normal",
                });
                await load();
              },
            ),
          ),
        );
        card.append(
          UB.button(
            "Ghi nhận hỏng",
            () =>
              UI.form(
                "Tài liệu hỏng",
                [["note", "Nội dung sự việc", "textarea", null, true]],
                async (b) => {
                  await UB.api("/api/loans/" + l.id + "/inspect", "POST", {
                    ...b,
                    condition: "damaged",
                  });
                  await load();
                },
              ),
            "danger",
          ),
        );
      }
      if (l.overdue)
        card.append(
          UB.button("Thông báo quá hạn", () =>
            UI.form(
              "Phát hành thông báo trên website",
              [
                ["title", "Tiêu đề", "text", null, true],
                ["body", "Nội dung thông báo", "textarea", null, true],
              ],
              async (b) => {
                await UB.api("/api/notices", "POST", {
                  ...b,
                  user_id: l.user_id,
                });
                await load();
              },
              {
                title: "Thông báo trả tài liệu quá hạn",
                body: "Vui lòng mang tài liệu và thẻ đến quầy thư viện để hoàn tất trả tài liệu.",
              },
            ),
          ),
        );
      return card;
    },
  );
}
function renewals() {
  UI.list("renewals", state.renewals, (r) => {
    const card = UI.card(r.title, [
      `${r.reader_name} · ${UI.labels[r.status]}`,
      r.reason || "",
      r.new_due ? "Hạn mới " + UB.date(r.new_due) : "",
    ]);
    if (r.status === "pending") {
      card.append(
        UB.button("Duyệt gia hạn", () =>
          UI.form(
            "Kiểm tra và gia hạn",
            [
              [
                "card_presented",
                "Đã xuất trình và kiểm tra thẻ",
                "checkbox",
                null,
                true,
              ],
            ],
            async (b) => {
              await UB.api("/api/renewals/" + r.id + "/process", "POST", {
                ...b,
                approve: true,
              });
              await load();
            },
          ),
        ),
      );
      card.append(
        UB.button(
          "Từ chối gia hạn",
          () =>
            UI.form(
              "Từ chối gia hạn",
              [["reason", "Lý do", "textarea", null, true]],
              async (b) => {
                await UB.api("/api/renewals/" + r.id + "/process", "POST", {
                  ...b,
                  approve: false,
                });
                await load();
              },
            ),
          "secondary",
        ),
      );
    }
    return card;
  });
}
async function load() {
  await StudentAdmin.load();
  const ids = [
    "requests",
    "loans",
    "renewals",
    "reservations",
    "incidents",
    "notices",
    "readers",
    "events",
  ];
  UI.documents = await UB.api("/api/documents");
  for (const key of ids) state[key] = await UB.api("/api/" + key);
  state.stats = await UB.api("/api/stats");
  Dashboard.render(state.stats);
  catalog();
  readers();
  requests();
  loans();
  renewals();
  UI.list("reservations", state.reservations, (r) => {
    const card = UI.card(r.title, [
      `${r.reader_name} · ${UI.labels[r.status]} · ${r.accession || ""}`,
    ]);
    if (["waiting", "ready"].includes(r.status))
      card.append(
        UB.button(
          "Hủy đặt trước",
          () =>
            UI.confirm("Hủy lượt đặt trước?", async () => {
              await UB.api("/api/reservations/" + r.id + "/cancel", "POST", {});
              await load();
            }),
          "secondary",
        ),
      );
    return card;
  });
  UI.list("incidents", state.incidents, (i) => {
    const card = UI.card(i.title, [
      `${i.accession} · ${UI.labels[i.kind]} · ${UI.labels[i.status]}`,
      i.note,
      i.resolution || "",
    ]);
    if (i.status === "open")
      card.append(
        UB.button("Hoàn tất xử lý", () =>
          UI.form(
            "Xác nhận xử lý vi phạm",
            [
              ["resolution", "Kết quả xử lý, căn cứ", "textarea", null, true],
              ["returned", "Đã thu hồi bản đủ điều kiện xếp giá", "checkbox"],
            ],
            async (b) => {
              await UB.api("/api/incidents/" + i.id + "/resolve", "POST", b);
              await load();
            },
          ),
        ),
      );
    return card;
  });
  UI.list("notices", state.notices, (n) =>
    UI.card("#" + n.id + " · " + n.title, [
      n.body,
      "Hạn phản hồi: " + UB.date(n.due_response),
    ]),
  );
  UI.list("events", state.events.slice(0, 50), (e) => {
    const labels = {
      shelved: "Đã xếp giá",
      inspected_normal: "Kiểm tra và hoàn tất thu hồi",
      received: "Tiếp nhận trả",
      checkout: "Cho mượn",
      approved: "Duyệt phiếu",
      rejected: "Từ chối phiếu",
      cancelled: "Hủy phiếu",
      copies_found: "Xác nhận bản trong kho",
      request_created: "Lập phiếu",
      copy_created: "Thêm bản tài liệu",
      copy_updated: "Sửa bản tài liệu",
      document_created: "Thêm đầu tài liệu",
      document_updated: "Sửa đầu tài liệu",
      cover_updated: "Cập nhật ảnh bìa",
      cover_removed: "Xóa ảnh bìa",
      document_deactivated: "Ngừng lưu thông",
      reader_verified: "Xác minh hồ sơ/thẻ",
      role_changed: "Thay đổi quyền",
      student_account_locked: "Khóa tài khoản sinh viên",
      student_account_unlocked: "Mở lại tài khoản sinh viên",
      renewed: "Gia hạn",
      renewal_rejected: "Từ chối gia hạn",
      lost: "Ghi nhận mất",
      damaged: "Ghi nhận hỏng",
      incident_resolved: "Hoàn tất xử lý sự việc",
      reservation_cancelled: "Hủy đặt trước",
      notice_published: "Phát hành thông báo",
    };
    const d = typeof e.details === "string" ? JSON.parse(e.details) : e.details;
    return UI.card(labels[e.action] || "Xử lý thư viện", [
      `${e.actor_name} · ${String(e.created_at)}`,
      `Khoản ${e.loan_id || "—"} · Phiếu ${e.request_id || "—"}`,
      d.old_due
        ? `Gia hạn: ${UB.date(d.old_due)} → ${UB.date(d.new_due)}`
        : d.location
          ? `Vị trí: ${d.location}`
          : d.resolution || d.note || d.reason || "Đã ghi nhận thao tác.",
    ]);
  });
}
document.getElementById("refresh").onclick = (e) => UB.busy(e.target, load);
document.getElementById("filters").onsubmit = (e) => {
  e.preventDefault();
  catalog();
};
document
  .getElementById("catalogActions")
  .append(UB.button("Thêm tài liệu", () => editDocument()));
document.getElementById("counter").onclick = () => {
  const readers = Object.fromEntries(
    state.readers
      .filter((r) => r.role === "reader")
      .map((r) => [r.id, `${r.name} · ${r.reader_code || "chưa xác minh"}`]),
  );
  const fields = [
    ["user_id", "Bạn đọc", "select", readers, true],
    ["note", "Ghi chú", "textarea"],
    ["agreement", "Bạn đọc đồng ý nội quy", "checkbox", null, true],
  ];
  for (const d of UI.documents.filter(
    (d) => d.active && d.category !== "reference_only",
  ))
    fields.push(["qty_" + d.id, d.title + " · Số bản", "number"]);
  UI.form("Ghi phiếu mượn tại quầy", fields, async (b) => {
    const items = UI.documents
      .map((d) => ({ document_id: d.id, quantity: b["qty_" + d.id] || 0 }))
      .filter((i) => i.quantity > 0);
    await UB.api("/api/counter-requests", "POST", {
      user_id: Number(b.user_id),
      note: b.note,
      agreement: b.agreement,
      items,
    });
    await load();
  });
};
(async () => {
  try {
    user = await UB.init();
    if (!["admin", "librarian"].includes(user?.role)) {
      window.location.replace("/");
      return;
    }
    document.getElementById("adminLink").hidden = false;
    StudentAdmin.init(user);
    await load();
    Shell.restoreAnchor();
  } catch (e) {
    const root = document.getElementById("catalog");
    root.setAttribute("aria-busy", "false");
    root.replaceChildren(
      Shell.empty("Chưa tải được dữ liệu", e.message, "circle-alert"),
      UB.button("Thử lại", () => location.reload(), "secondary"),
    );
    UB.message(e.message, true);
  }
})();

document.getElementById("requestFilters").onsubmit = (e) => {
  e.preventDefault();
  requests();
};
document.getElementById("overdueOnly").onchange = loans;
document.getElementById("readerSearch").oninput = readers;

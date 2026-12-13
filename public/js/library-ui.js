"use strict";
const UI = {
  categories: {
    textbook: "Giáo trình",
    specialist: "Tham khảo chuyên ngành",
    general: "Tham khảo thông thường",
    reference_only: "Không mượn về nhà",
  },
  labels: {
    ...UB.statuses,
    available: "Sẵn sàng",
    borrowed: "Đang mượn",
    received: "Đã tiếp nhận",
    closed: "Đã thu hồi",
    incident: "Đang xử lý",
    awaiting_shelving: "Chờ xếp giá",
    reserved: "Dành cho đặt trước",
    damaged: "Hỏng",
    lost: "Mất",
    unavailable: "Ngừng lưu thông",
    waiting: "Đang chờ",
    ready: "Sẵn sàng nhận",
    fulfilled: "Đã nhận",
    open: "Đang xử lý",
    resolved: "Đã giải quyết",
  },
  groups: {
    student: "Sinh viên",
    faculty: "Cán bộ/giảng viên",
    researcher: "Nghiên cứu viên",
    other: "Khác",
  },
  node: UB.el,
  card(title, lines = []) {
    const c = UB.el("article", undefined, "request-card");
    c.append(UB.el("h3", title));
    for (const l of lines) c.append(UB.el("p", l));
    return c;
  },
  groupActions(card) {
    const buttons = [...card.children].filter(child => child.matches('button'));
    if (buttons.length) {
      const actions = UB.el('div', undefined, 'actions');
      actions.append(...buttons);
      card.append(actions);
    }
    return card;
  },
  list(id, rows, render) {
    const root = document.getElementById(id);
    root.replaceChildren();
    if (!rows.length) root.append(UB.el("p", "Chưa có dữ liệu."));
    for (const row of rows) root.append(UI.groupActions(render(row)));
  },
  form(title, fields, save, initial = {}) {
    const d = document.getElementById("editorDialog"),
      f = document.getElementById("editorForm");
    document.getElementById("editorTitle").textContent = title;
    document.getElementById("editorError").textContent = "";
    f.replaceChildren();
    const inputs = {};
    const selectionPreviews = [];
    for (const field of fields) {
      const [key, label, type = "text", options, required = false] = field;
      const lab = UB.el("label", label);
      let input;
      if (type === "select") {
        input = UB.el("select");
        for (const [v, t] of Object.entries(options))
          input.add(new Option(t, v));
      } else {
        input = UB.el(type === "textarea" ? "textarea" : "input");
        if (type !== "textarea") input.type = type;
      }
      input.name = key;
      input.setAttribute("aria-label", label);
      input.required = required;
      if (type === "checkbox") {
        input.checked = Boolean(initial[key]);
        lab.classList.add("check");
      } else if (initial[key] !== undefined && initial[key] !== null)
        input.value = initial[key];
      if (type === "number") input.min = "0";
      lab.append(input);
      if (type === 'select') {
        // Native selects cannot wrap a long selected name. Show its full value when it does not fit.
        const preview = UB.el('span', undefined, 'select-value');
        preview.hidden = true;
        preview.setAttribute('aria-hidden', 'true');
        lab.append(preview);
        const update = () => {
          const selected = input.selectedOptions[0]?.textContent || '';
          const context = document.createElement('canvas').getContext('2d');
          const style = getComputedStyle(input);
          context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
          preview.textContent = selected;
          preview.hidden = context.measureText(selected).width <= input.clientWidth - 48;
          input.title = selected;
        };
        input.addEventListener('change', update);
        selectionPreviews.push({input, update});
      }
      f.append(lab);
      inputs[key] = { input, type };
    }
    const submit = UB.el("button", "Lưu");
    submit.type = "submit";
    f.append(submit);
    f.onsubmit = async (e) => {
      e.preventDefault();
      submit.disabled = true;
      const body = {};
      for (const [k, { input, type }] of Object.entries(inputs))
        body[k] =
          type === "checkbox"
            ? input.checked
            : type === "number"
              ? input.value === ""
                ? null
                : Number(input.value)
              : input.value;
      try {
        await save(body);
        d.close();
      } catch (error) {
        document.getElementById("editorError").textContent = error.message;
      } finally {
        submit.disabled = false;
      }
    };
    document.getElementById("closeEditor").onclick = () => d.close();
    d.showModal();
    const observer = new ResizeObserver(() => selectionPreviews.forEach(p => p.update()));
    for (const {input, update} of selectionPreviews) {
      update();
      observer.observe(input);
    }
    d.addEventListener('close', () => observer.disconnect(), {once: true});
  },
  async confirm(label, fn) {
    if (await UB.confirm(label)) await fn();
  },
  policy() {
    const root = document.getElementById("policyText");
    for (const line of [
      "CBTV xác minh thẻ và nhóm trước cho mượn. Bạn đọc kiểm nhận sách và nhận lại thẻ tại quầy.",
      "Sinh viên: giáo trình tối đa 10 cuốn trong 150 ngày; tham khảo chuyên ngành tối đa 5 cuốn trong 90 ngày (gia hạn tối đa 2 lần, mỗi lần 3 ngày); tham khảo thông thường tối đa 3 cuốn trong 15 ngày. Tổng không quá 10 cuốn; tổng ngoài giáo trình không quá 5 cuốn.",
      "Cán bộ/giảng viên: giáo trình tối đa 10 cuốn, tham khảo chuyên ngành tối đa 5 cuốn, tham khảo thông thường tối đa 5 cuốn. Hai loại đầu thuộc bộ môn: không giới hạn thời gian khi đã được xác nhận; ngoài bộ môn: giáo trình 150 ngày, chuyên ngành 90 ngày. Tham khảo thông thường: 15 ngày. Chuyên ngành có thời hạn và tham khảo thông thường được gia hạn tối đa 2 lần, mỗi lần 3 ngày.",
      "Nghiên cứu viên: giáo trình tối đa 5 cuốn trong 150 ngày; tham khảo chuyên ngành tối đa 10 cuốn trong 30 ngày (gia hạn tối đa 2 lần, mỗi lần 3 ngày); tham khảo thông thường tối đa 10 cuốn trong 15 ngày. Nhóm khác: tổng tối đa 3 cuốn trong 15 ngày, không gia hạn.",
      "Không mượn về nhà tài liệu quý hiếm, nội sinh, tra cứu, báo/tạp chí. Gia hạn chỉ khi chưa quá hạn, còn lượt, còn bản sẵn sàng, không có đặt trước và được CBTV duyệt; cộng 3 ngày từ hạn cũ.",
      "Trả tại quầy, kiểm tra và hoàn tất thu hồi; bản chờ xếp giá trước khi sẵn sàng hoặc phục vụ đặt trước. Mất/hỏng không tự đưa về kho khả dụng.",
    ])
      root.append(UB.el("p", line));
  },
  async detail(id, staff = false, refresh) {
    const d = await UB.api("/api/documents/" + id);
    const root = document.getElementById("detailContent");
    root.replaceChildren();
    for (const [label, v] of [
      ["Nhan đề", d.title],
      ["Tác giả", d.author],
      ["Mã", d.code],
      ["Nhóm", UI.categories[d.category]],
      ["ISBN", d.isbn],
      ["ISSN", d.issn],
      ["Từ khóa", d.keywords],
      ["NXB", d.publisher],
      ["Nơi XB", d.publication_place],
      ["Năm XB", d.publication_year],
      ["Ngôn ngữ", d.language],
      ["Kiểu", d.format],
      ["DDC", d.ddc],
      ["Cutter", d.cutter],
      ["Học phần", d.course_code],
      ["Mô tả", d.description],
    ])
      root.append(UB.el("p", `${label}: ${v || "—"}`));
    for (const cp of d.copies) {
      const card = UI.card(cp.accession, [
        `${cp.location} · ${UI.labels[cp.status]}`,
      ]);
      if (staff) {
        if (["lost", "damaged"].includes(cp.status))
          card.append(
            UB.button(
              "Xác nhận phục hồi bản",
              () => {
                document.getElementById("detailDialog").close();
                UI.form(
                  "Phục hồi bản đã xử lý mất/hỏng",
                  [
                    ["note", "Căn cứ tìm lại/sửa chữa", "textarea", null, true],
                    [
                      "condition_confirmed",
                      "Đã kiểm tra thực tế, đủ điều kiện xếp giá",
                      "checkbox",
                      null,
                      true,
                    ],
                  ],
                  async (b) => {
                    await UB.api(
                      "/api/copies/" + cp.id + "/recover",
                      "POST",
                      b,
                    );
                    await refresh();
                  },
                );
              },
              "secondary",
            ),
          );
        if (cp.status === "awaiting_shelving")
          card.append(
            UB.button("Xếp giá", () =>
              UI.confirm(
                "Đã xếp đúng giá và kiểm tra tình trạng?",
                async () => {
                  await UB.api("/api/copies/" + cp.id + "/shelve", "POST", {});
                  await refresh();
                  await UI.detail(id, staff, refresh);
                },
              ),
            ),
          );
        if (["available", "unavailable"].includes(cp.status))
          card.append(
            UB.button("Sửa bản", () => {
              document.getElementById("detailDialog").close();
              UI.form(
                "Sửa bản tài liệu",
                [
                  ["accession", "Số ĐKCB", "text", null, true],
                  ["location", "Vị trí giá", "text", null, true],
                  [
                    "status",
                    "Trạng thái",
                    "select",
                    {
                      available: UI.labels.available,
                      unavailable: UI.labels.unavailable,
                    },
                  ],
                ],
                async (b) => {
                  await UB.api("/api/copies/" + cp.id, "PATCH", b);
                  await refresh();
                },
                cp,
              );
            }),
          );
      }
      root.append(UI.groupActions(card));
    }
    if (staff)
      root.append(
        UB.button("Thêm bản tài liệu", () => {
          document.getElementById("detailDialog").close();
          UI.form(
            "Thêm bản tài liệu",
            [
              ["accession", "Số ĐKCB", "text", null, true],
              ["location", "Vị trí giá", "text", null, true],
            ],
            async (b) => {
              await UB.api("/api/documents/" + id + "/copies", "POST", b);
              await refresh();
            },
          );
        }),
      );
    const dialog = document.getElementById("detailDialog");
    if (!dialog.open) dialog.showModal();
  },
  documents: [],
  catalog(staff, extra) {
    let rows = UI.documents;
    const q = document
        .getElementById("search")
        .value.trim()
        .toLocaleLowerCase("vi"),
      category = document.getElementById("category").value;
    rows = rows.filter(
      (d) =>
        (!q ||
          [
            d.title,
            d.author,
            d.code,
            d.copy_codes,
            d.isbn,
            d.issn,
            d.keywords,
            d.ddc,
            d.cutter,
            d.course_code,
            d.language,
            d.publication_year,
          ]
            .join(" ")
            .toLocaleLowerCase("vi")
            .includes(q)) &&
        (!category || d.category === category),
    );
    rows = rows.filter(
      (d) =>
        (!document.getElementById("languageFilter").value ||
          d.language
            .toLowerCase()
            .includes(
              document.getElementById("languageFilter").value.toLowerCase(),
            )) &&
        (!document.getElementById("formatFilter").value ||
          d.format
            .toLowerCase()
            .includes(
              document.getElementById("formatFilter").value.toLowerCase(),
            )) &&
        (!document.getElementById("yearFrom").value ||
          d.publication_year >=
            Number(document.getElementById("yearFrom").value)) &&
        (!document.getElementById("yearTo").value ||
          d.publication_year <=
            Number(document.getElementById("yearTo").value)),
    );
    const sort = document.getElementById("sort").value;
    rows.sort((a, b) =>
      ["publication_year", "added_at", "use_count"].includes(sort)
        ? String(b[sort] || "").localeCompare(
            String(a[sort] || ""),
            undefined,
            { numeric: true },
          )
        : String(a[sort] || "").localeCompare(String(b[sort] || ""), "vi"),
    );
    if (document.getElementById("direction").value === "desc") rows.reverse();
    UI.list("catalog", rows, (d) => {
      const card = UI.card(d.title, [
        d.author,
        `${UI.categories[d.category]} · Mã ${d.code}`,
        `Sẵn sàng: ${d.available} / ${d.total_copies}${d.active ? "" : " · Ngừng cho mượn"}`,
      ]);
      card.dataset.documentId = d.id;
      card.className = "card";
      card.append(
        UB.button(
          "Chi tiết",
          () => UI.detail(d.id, staff, extra.refresh),
          "secondary",
        ),
      );
      extra.buttons(card, d);
      return card;
    });
  },
  requestCard(r) {
    const card = UI.card("Phiếu #" + r.id, [
      `${r.reader_name} · ${UI.labels[r.status]}`,
      `Ngày lập: ${String(r.created_at).slice(0, 10)} · ${r.source === "counter" ? "Tại quầy" : "Trực tuyến"}`,
      `Ghi chú: ${r.note || "Không có"}`,
    ]);
    card.dataset.requestId = r.id;
    for (const i of r.items)
      card.append(
        UB.el(
          "p",
          `${i.title} · ${i.accession || "Chưa tìm bản"} · ${i.location || ""}`,
        ),
      );
    return card;
  },
  loanCard(l) {
    const card = UI.card(l.title, [
      `Khoản #${l.id} · ${l.accession} · ${l.reader_name}`,
      `${UI.labels[l.state]}${l.overdue ? " · QUÁ HẠN" : ""}`,
      `Mượn ${UB.date(l.checkout_date)} · Hạn: ${l.due_date ? UB.date(l.due_date) : "Không giới hạn"}`,
      `Đã gia hạn: ${l.renewal_count}/${l.max_renewals}`,
    ]);
    card.dataset.loanId = l.id;
    return card;
  },
};
document.getElementById("closeDetail").onclick = () =>
  document.getElementById("detailDialog").close();
UI.policy();

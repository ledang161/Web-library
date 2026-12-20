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
    const buttons = [...card.children].filter((child) =>
      child.matches("button"),
    );
    if (buttons.length) {
      const actions = UB.el("div", undefined, "actions");
      actions.append(...buttons);
      card.append(actions);
    }
    return card;
  },
  list(id, rows, render) {
    const root = document.getElementById(id);
    root.replaceChildren();
    root.setAttribute("aria-busy", "false");
    if (!rows.length) {
      root.append(
        Shell.empty(
          "Chưa có dữ liệu trong mục này",
          "Các yêu cầu, tài liệu và hoạt động thực tế sẽ xuất hiện tại đây.",
        ),
      );
      return;
    }
    UI.listPages ||= {};
    const size = 12,
      pages = Math.ceil(rows.length / size),
      page = Math.min(UI.listPages[id] || 1, pages);
    for (const row of rows.slice((page - 1) * size, page * size)) {
      const card = render(row);
      if (
        row.document_id &&
        row.title &&
        !card.querySelector(":scope > .cover-media")
      ) {
        card.classList.add("has-thumbnail");
        card.prepend(
          UI.cover(
            UI.documents.find((d) => d.id === row.document_id) || row,
            "thumbnail",
          ),
        );
      }
      root.append(UI.groupActions(card));
    }
    if (pages > 1) {
      const controls = UB.el("div", undefined, "pagination actions");
      const back = UB.button(
          "Trang trước",
          () => {
            UI.listPages[id] = page - 1;
            UI.list(id, rows, render);
          },
          "secondary",
        ),
        next = UB.button(
          "Trang sau",
          () => {
            UI.listPages[id] = page + 1;
            UI.list(id, rows, render);
          },
          "secondary",
        );
      back.disabled = page === 1;
      next.disabled = page === pages;
      controls.append(back, UB.el("span", `${page} / ${pages}`), next);
      root.append(controls);
    }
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
      if (type === "file") input.accept = "image/jpeg,image/png,image/webp";
      input.name = key;
      input.setAttribute("aria-label", label);
      input.required = required;
      if (type === "checkbox") {
        input.checked = Boolean(initial[key]);
        lab.classList.add("check");
      } else if (
        type !== "file" &&
        initial[key] !== undefined &&
        initial[key] !== null
      )
        input.value = initial[key];
      if (type === "number") input.min = "0";
      lab.append(input);
      if (type === "file") {
        const preview = UB.el("div", undefined, "cover-preview");
        preview.hidden = true;
        lab.append(preview);
        let objectUrl;
        input.addEventListener("change", () => {
          if (objectUrl) URL.revokeObjectURL(objectUrl);
          preview.replaceChildren();
          preview.hidden = !input.files.length;
          if (input.files.length) {
            objectUrl = URL.createObjectURL(input.files[0]);
            const img = UB.el("img");
            img.src = objectUrl;
            img.alt = "Xem trước ảnh vừa chọn";
            preview.append(img, UB.el("span", input.files[0].name, "muted"));
          }
        });
        d.addEventListener(
          "close",
          () => {
            if (objectUrl) URL.revokeObjectURL(objectUrl);
          },
          { once: true },
        );
      }
      if (type === "select") {
        // Native selects cannot wrap a long selected name. Show its full value when it does not fit.
        const preview = UB.el("span", undefined, "select-value");
        preview.hidden = true;
        preview.setAttribute("aria-hidden", "true");
        lab.append(preview);
        const update = () => {
          const selected = input.selectedOptions[0]?.textContent || "";
          const context = document.createElement("canvas").getContext("2d");
          const style = getComputedStyle(input);
          context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
          preview.textContent = selected;
          preview.hidden =
            context.measureText(selected).width <= input.clientWidth - 48;
          input.title = selected;
        };
        input.addEventListener("change", update);
        selectionPreviews.push({ input, update });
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
      submit.textContent = "Đang lưu…";
      const body = {};
      for (const [k, { input, type }] of Object.entries(inputs))
        body[k] =
          type === "file"
            ? input.files[0] || null
            : type === "checkbox"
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
        submit.textContent = "Lưu";
      }
    };
    document.getElementById("closeEditor").onclick = () => d.close();
    d.showModal();
    const observer = new ResizeObserver(() =>
      selectionPreviews.forEach((p) => p.update()),
    );
    for (const { input, update } of selectionPreviews) {
      update();
      observer.observe(input);
    }
    d.addEventListener("close", () => observer.disconnect(), { once: true });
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
  requestCard(r) {
    const card = UI.card("Phiếu #" + r.id, [
      r.reader_name,
      `Ngày lập: ${String(r.created_at).slice(0, 10)} · ${r.source === "counter" ? "Tại quầy" : "Trực tuyến"}`,
      `Ghi chú: ${r.note || "Không có"}`,
    ]);
    card.dataset.requestId = r.id;
    card.insertBefore(UI.badge(r.status), card.children[1]);
    if (r.status === "approved")
      card.append(
        UB.el(
          "p",
          "Đã duyệt chưa giữ bản. Cán bộ kiểm tra thẻ, hạn mức và bản thực tế khi cho mượn.",
          "muted",
        ),
      );
    for (const i of r.items) {
      const item = UB.el("div", undefined, "request-item");
      const d = UI.documents.find((d) => d.id === i.document_id) || i;
      item.append(
        UI.cover(d, "thumbnail"),
        UB.el(
          "p",
          `${i.title} · ${i.accession || "Chưa tìm bản"} · ${i.location || ""}`,
        ),
      );
      card.append(item);
    }
    return card;
  },
  loanCard(l) {
    const card = UI.card(l.title, [
      `Khoản #${l.id} · ${l.accession} · ${l.reader_name}`,
      `Mượn ${UB.date(l.checkout_date)} · Hạn: ${l.due_date ? UB.date(l.due_date) : "Không giới hạn"}`,
      `Đã gia hạn: ${l.renewal_count}/${l.max_renewals}`,
    ]);
    card.dataset.loanId = l.id;
    const flags = UB.el("div", undefined, "actions");
    flags.append(UI.badge(l.state));
    if (l.overdue) flags.append(UI.badge("overdue"));
    card.insertBefore(flags, card.children[1]);
    card.classList.add("has-thumbnail");
    card.prepend(UI.cover(l, "thumbnail"));
    if (!l.closed_at && l.due_date) {
      const remaining = Math.round(
        (Date.parse(l.due_date) - Date.parse(UB.session.today)) / 86400000,
      );
      const duration = Math.max(
        1,
        Math.round(
          (Date.parse(l.due_date) - Date.parse(l.checkout_date)) / 86400000,
        ),
      );
      const time = UB.el(
          "div",
          undefined,
          "time-progress" + (remaining < 0 ? " overdue" : ""),
        ),
        progress = UB.el("progress");
      progress.max = duration;
      progress.value = Math.min(duration, Math.max(0, duration - remaining));
      progress.setAttribute(
        "aria-label",
        "Thời gian đã sử dụng của khoản mượn",
      );
      time.append(
        UB.el(
          "p",
          remaining < 0
            ? `Quá hạn ${-remaining} ngày`
            : remaining === 0
              ? "Đến hạn hôm nay"
              : `Còn ${remaining} ngày đến hạn`,
        ),
        progress,
      );
      card.append(time);
    } else if (!l.due_date)
      card.append(
        UB.el("p", "Không giới hạn thời gian · Không cần gia hạn", "muted"),
      );
    return card;
  },
};
document.getElementById("closeDetail").onclick = () =>
  document.getElementById("detailDialog").close();
UI.policy();

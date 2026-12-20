"use strict";
Object.assign(UI, {
  documents: [],
  page: 1,
  view: "grid",
  shelf: "new",
  searchText(value) {
    return String(value ?? "")
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .replace(/[đĐ]/g, "d")
      .toLocaleLowerCase("vi");
  },
  cover(d, mode = "card") {
    const category = Object.hasOwn(UI.categories, d.category)
      ? d.category
      : "general";
    const fallback = "/assets/images/cover-" + category + ".svg";
    const linkedCover =
      /^https:\/\/covers\.openlibrary\.org\/b\/id\/[1-9]\d*-L\.jpg\?default=false$/.test(
        d.cover_image_path || "",
      );
    const validCover =
      linkedCover ||
      /^\/media\/covers\/[a-f0-9-]{36}\.webp$/.test(d.cover_image_path || "");
    const fig = UB.el("figure", undefined, "cover-media " + mode),
      frame = UB.el("div", undefined, "image-frame"),
      img = UB.el("img", undefined, "cover-image");
    const caption = UB.el(
      "figcaption",
      validCover && d.cover_image_kind === "official"
        ? "Ảnh bìa tài liệu"
        : "Ảnh minh họa",
      "cover-caption",
    );
    img.src = validCover ? d.cover_image_path : fallback;
    img.alt = validCover
      ? d.cover_image_alt || "Bìa tài liệu: " + d.title
      : "Ảnh minh họa danh mục " + UI.categories[category];
    img.loading = mode === "detail" ? "eager" : "lazy";
    img.decoding = "async";
    img.referrerPolicy = "no-referrer";
    img.width = 400;
    img.height = 600;
    img.addEventListener(
      "error",
      () => {
        if (img.getAttribute("src") === fallback) return;
        img.src = fallback;
        img.alt = "Ảnh minh họa danh mục " + UI.categories[category];
        caption.textContent = "Ảnh minh họa · Chưa tải được bìa";
      },
      { once: true },
    );
    frame.append(img);
    fig.append(frame, caption);
    return fig;
  },
  badge(status) {
    return UB.el(
      "span",
      UI.labels[status] || status,
      "status-badge status-" + status,
    );
  },
  bookCard(d, staff, extra) {
    const card = UB.el("article", undefined, "card book-card");
    card.dataset.documentId = d.id;
    const body = UB.el("div", undefined, "book-card-body");
    body.append(
      UB.el("p", UI.categories[d.category], "book-category"),
      UB.el("h3", d.title),
      UB.el("p", d.author, "book-author"),
      UB.el(
        "p",
        "Mã " + d.code + (d.publication_year ? " · " + d.publication_year : ""),
        "book-code",
      ),
    );
    const availability = UB.el("div", undefined, "book-availability");
    const state = !d.active
      ? "unavailable"
      : d.category === "reference_only"
        ? "reference_only"
        : d.available > 0
          ? "available"
          : "not_ready";
    availability.append(
      UI.badge(state),
      UB.el(
        "span",
        `${Number(d.available || 0)} / ${Number(d.total_copies || 0)} bản sẵn sàng`,
      ),
    );
    body.append(availability);
    const actions = UB.el("div", undefined, "actions");
    actions.append(
      UB.button(
        "Chi tiết",
        () => UI.detail(d.id, staff, extra.refresh),
        "secondary small",
      ),
    );
    extra.buttons(actions, d);
    actions.querySelectorAll("button").forEach((b) => b.classList.add("small"));
    body.append(actions);
    card.append(UI.cover(d), body);
    return card;
  },
  catalog(staff, extra) {
    UI.context = { staff, extra };
    const value = (id) =>
      UI.searchText(document.getElementById(id)?.value.trim() || "");
    const q = value("search"),
      category = value("category");
    let rows = UI.documents.filter((d) => {
      const searchable = UI.searchText(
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
        ].join(" "),
      );
      const available = value("availabilityFilter");
      return (
        (!q || searchable.includes(q)) &&
        (!category || category === d.category) &&
        (!value("authorFilter") ||
          UI.searchText(d.author).includes(value("authorFilter"))) &&
        (!value("publisherFilter") ||
          UI.searchText(d.publisher).includes(value("publisherFilter"))) &&
        (!value("subjectFilter") ||
          UI.searchText([d.keywords, d.course_code].join(" ")).includes(
            value("subjectFilter"),
          )) &&
        (!value("languageFilter") ||
          UI.searchText(d.language).includes(value("languageFilter"))) &&
        (!value("formatFilter") ||
          UI.searchText(d.format).includes(value("formatFilter"))) &&
        (!value("yearFrom") ||
          d.publication_year >= Number(value("yearFrom"))) &&
        (!value("yearTo") || d.publication_year <= Number(value("yearTo"))) &&
        (!available ||
          (available === "available"
            ? d.active && d.available > 0
            : available === "inactive"
              ? !d.active
              : d.available === 0))
      );
    });
    const sort = value("sort"),
      direction = value("direction");
    rows.sort((a, b) =>
      ["publication_year", "added_at", "use_count"].includes(sort)
        ? String(b[sort] || "").localeCompare(
            String(a[sort] || ""),
            undefined,
            { numeric: true },
          )
        : String(a[sort] || "").localeCompare(String(b[sort] || ""), "vi"),
    );
    if (direction === "desc") rows.reverse();
    const size = Number(value("pageSize") || 12),
      pages = Math.max(1, Math.ceil(rows.length / size));
    UI.page = Math.min(UI.page, pages);
    const root = document.getElementById("catalog");
    root.replaceChildren();
    root.setAttribute("aria-busy", "false");
    root.classList.toggle("catalog-list", UI.view === "list");
    const invalidYears =
      value("yearFrom") &&
      value("yearTo") &&
      Number(value("yearFrom")) > Number(value("yearTo"));
    document.getElementById("resultCount").textContent = invalidYears
      ? "Khoảng năm chưa hợp lệ"
      : `${rows.length} tài liệu · Trang ${UI.page} / ${pages}`;
    if (!rows.length || invalidYears)
      root.append(
        Shell.empty(
          invalidYears
            ? "Kiểm tra khoảng năm"
            : UI.documents.length
              ? "Chưa tìm thấy tài liệu phù hợp"
              : "Danh mục đang được chuẩn bị",
          invalidYears
            ? "Năm bắt đầu không được lớn hơn năm kết thúc."
            : UI.documents.length
              ? "Thử từ khóa khác hoặc đặt lại bộ lọc."
              : "Tài liệu và các bản thực tế sẽ hiển thị khi được cán bộ thư viện bổ sung.",
        ),
      );
    else
      for (const d of rows.slice((UI.page - 1) * size, UI.page * size))
        root.append(UI.bookCard(d, staff, extra));
    const pagination = document.getElementById("catalogPagination");
    pagination.replaceChildren();
    if (rows.length) {
      const change = (delta) => {
        UI.page += delta;
        UI.catalog(staff, extra);
        document.getElementById("catalog").scrollIntoView({ block: "start" });
      };
      const prev = UB.button("Trang trước", () => change(-1), "secondary"),
        next = UB.button("Trang sau", () => change(1), "secondary");
      prev.disabled = UI.page <= 1;
      next.disabled = UI.page >= pages;
      pagination.append(
        prev,
        UB.el(
          "span",
          `${(UI.page - 1) * size + 1}–${Math.min(UI.page * size, rows.length)} / ${rows.length}`,
        ),
        next,
      );
    }
  },
  home() {
    const tiles = document.getElementById("categoryTiles");
    if (!tiles) return;
    tiles.replaceChildren();
    for (const [category, label] of Object.entries(UI.categories)) {
      const button = UB.button(
        "",
        () => {
          document.getElementById("category").value = category;
          UI.page = 1;
          UI.catalog(UI.context.staff, UI.context.extra);
          location.hash = "catalog";
        },
        "category-tile",
      );
      const icon = UB.el("span", undefined, "tile-icon");
      icon.append(
        Shell.icon(category === "reference_only" ? "archive" : "book-open"),
      );
      const text = UB.el("span");
      text.append(
        UB.el("strong", label),
        UB.el(
          "small",
          UI.documents.filter((d) => d.category === category).length +
            " đầu tài liệu",
        ),
      );
      button.append(icon, text);
      tiles.append(button);
    }
    const shelf = document.getElementById("discoveryBooks");
    let rows = UI.documents.filter((d) => d.active);
    if (UI.shelf === "popular")
      rows = rows
        .filter((d) => d.use_count > 0)
        .sort((a, b) => b.use_count - a.use_count);
    else if (UI.shelf === "available")
      rows = rows.filter(
        (d) => d.available > 0 && d.category !== "reference_only",
      );
    else
      rows.sort((a, b) => String(b.added_at).localeCompare(String(a.added_at)));
    shelf.replaceChildren();
    for (const d of rows.slice(0, 4))
      shelf.append(UI.bookCard(d, UI.context.staff, UI.context.extra));
    if (!rows.length)
      shelf.append(
        Shell.empty(
          UI.shelf === "popular"
            ? "Chưa có lượt mượn được ghi nhận"
            : UI.shelf === "available"
              ? "Chưa có bản sẵn sàng"
              : "Hành trình đọc bắt đầu từ danh mục",
          UI.shelf === "popular"
            ? "Danh sách này được tổng hợp từ các lượt cho mượn thực tế."
            : "Bạn có thể tra cứu danh mục hoặc xem hướng dẫn mượn trả trong lúc thư viện bổ sung tài liệu.",
        ),
      );
  },
  async uploadCover(id, file, source, alt, kind = "official") {
    const params = new URLSearchParams({
      source,
      alt: alt || "",
      kind,
      rights_confirmed: "true",
    });
    const response = await fetch(`/api/documents/${id}/cover?${params}`, {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "Content-Type": file.type,
        "X-CSRF-Token": UB.session.csrfToken,
      },
      body: file,
      signal: AbortSignal.timeout(30000),
    });
    const body = await response.json();
    if (!response.ok) throw Error(body.message || "Không thể tải ảnh bìa.");
    return body;
  },
  coverEditor(d, refresh) {
    document.getElementById("detailDialog").close();
    UI.form(
      "Quản lý ảnh bìa",
      [
        [
          "file",
          "Chọn ảnh JPEG, PNG hoặc WebP (tối đa 5 MB)",
          "file",
          null,
          !d.cover_image_path,
        ],
        ["source", "Nguồn ảnh / quyền sử dụng", "text", null, true],
        ["alt", "Nội dung thay thế", "text"],
        [
          "kind",
          "Loại ảnh",
          "select",
          {
            official: "Ảnh bìa đúng tài liệu và phiên bản",
            illustration: "Ảnh minh họa (không phải bìa chính thức)",
          },
        ],
        [
          "rights",
          "Tôi đã kiểm tra và có quyền sử dụng ảnh này",
          "checkbox",
          null,
          true,
        ],
      ],
      async (b) => {
        if (b.file) {
          if (b.file.size > 5 * 1024 * 1024)
            throw Error("Ảnh bìa tối đa 5 MB.");
          await UI.uploadCover(d.id, b.file, b.source, b.alt, b.kind);
        } else
          await UB.api("/api/documents/" + d.id + "/cover", "PATCH", {
            source: b.source,
            alt: b.alt,
            kind: b.kind,
            rights_confirmed: b.rights,
          });
        await refresh();
        UB.message("Đã lưu ảnh bìa tài liệu.");
      },
      {
        source: d.cover_image_source,
        alt: d.cover_image_alt,
        kind: d.cover_image_kind || "official",
      },
    );
    document.getElementById("editorForm").prepend(UI.cover(d, "detail"));
  },
  async detail(id, staff = false, refresh = () => {}) {
    const d = await UB.api("/api/documents/" + id),
      root = document.getElementById("detailContent");
    root.replaceChildren();
    const layout = UB.el("div", undefined, "detail-layout"),
      information = UB.el("div");
    information.append(
      UB.el("p", UI.categories[d.category], "book-category"),
      UB.el("h3", d.title, "detail-title"),
      UB.el("p", d.author, "book-author"),
    );
    const meta = UB.el("dl", undefined, "detail-meta");
    for (const [label, v] of [
      ["ISBN", d.isbn],
      ["Mã tài liệu", d.code],
      ["Nhà xuất bản", d.publisher],
      ["Năm xuất bản", d.publication_year],
      ["Ngôn ngữ", d.language],
      ["Kiểu tài liệu", d.format],
    ]) {
      const item = UB.el("div");
      item.append(UB.el("dt", label), UB.el("dd", v || "Chưa có thông tin"));
      meta.append(item);
    }
    information.append(
      meta,
      UB.el(
        "p",
        `${d.copies.filter((cp) => cp.status === "available").length} bản sẵn sàng / ${d.copies.length} bản trong thư viện`,
      ),
    );
    const p = d.borrowing_policy;
    const policy =
      d.category === "reference_only"
        ? "Tài liệu không được mượn về nhà."
        : p
          ? `${UI.groups[p.group]}: tối đa ${p.max} cuốn loại này, ${p.days} ngày từ khi cho mượn; ${p.renewals ? "tối đa " + p.renewals + " lần gia hạn, mỗi lần 3 ngày." : "không gia hạn."}${p.subject_confirmation_required ? " Tài liệu thuộc bộ môn đã được CBTV xác nhận có thể mượn không giới hạn thời gian; không cần gia hạn." : ""}${p.verified ? "" : " Hồ sơ chưa được xác minh; vui lòng liên hệ cán bộ."} Gia hạn phải được CBTV duyệt và đáp ứng đủ điều kiện.`
          : "Đăng nhập bằng tài khoản bạn đọc để xem thời hạn áp dụng cho nhóm của bạn. Hạn trả được xác định khi cán bộ xác nhận cho mượn.";
    information.append(UB.el("p", policy, "policy-summary"));
    const actions = UB.el("div", undefined, "actions");
    UI.context?.extra.buttons(actions, d);
    if (staff) {
      actions.append(
        UB.button(
          "Quản lý ảnh bìa",
          () => UI.coverEditor(d, refresh),
          "secondary",
        ),
      );
      if (d.cover_image_path)
        actions.append(
          UB.button(
            "Xóa ảnh bìa",
            () =>
              UI.confirm(
                "Xóa ảnh bìa và dùng ảnh minh họa mặc định?",
                async () => {
                  await UB.api("/api/documents/" + id + "/cover", "DELETE");
                  await refresh();
                  await UI.detail(id, staff, refresh);
                  UB.message("Đã xóa ảnh bìa.");
                },
              ),
            "danger",
          ),
        );
    }
    information.append(actions);
    layout.append(UI.cover(d, "detail"), information);
    root.append(layout);
    if (d.cover_image_source)
      root.append(UB.el("p", "Nguồn ảnh: " + d.cover_image_source, "muted"));
    if (d.description)
      root.append(UB.el("div", d.description, "detail-description"));
    const extra = UB.el("dl", undefined, "detail-meta");
    for (const [label, v] of [
      ["ISSN", d.issn],
      ["Từ khóa", d.keywords],
      ["Nơi xuất bản", d.publication_place],
      ["DDC", d.ddc],
      ["Cutter", d.cutter],
      ["Học phần", d.course_code],
    ])
      if (v) {
        const item = UB.el("div");
        item.append(UB.el("dt", label), UB.el("dd", v));
        extra.append(item);
      }
    root.append(extra, UB.el("h3", "Các bản tài liệu trong thư viện"));
    const copies = UB.el("div", undefined, "copy-list");
    for (const cp of d.copies)
      copies.append(UI.copyCard(cp, d.id, staff, refresh));
    if (!d.copies.length)
      copies.append(
        Shell.empty(
          "Chưa có bản vật lý",
          "Cán bộ thư viện sẽ bổ sung thông tin từng bản và vị trí trong kho.",
        ),
      );
    root.append(copies);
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
    if (d.related?.length) {
      const related = UB.el("div", undefined, "detail-related");
      related.append(UB.el("h3", "Tài liệu cùng danh mục"));
      const list = UB.el("div", undefined, "request-list");
      for (const r of d.related) {
        const b = UB.button(
          r.title,
          () => UI.detail(r.id, staff, refresh),
          "secondary",
        );
        list.append(b);
      }
      related.append(list);
      root.append(related);
    }
    const dialog = document.getElementById("detailDialog");
    if (!dialog.open) dialog.showModal();
  },
  copyCard(cp, id, staff, refresh) {
    const card = UI.card(cp.accession, [
      `${cp.location} · ${UI.labels[cp.status]}`,
    ]);
    if (staff) {
      if (cp.status === "awaiting_shelving")
        card.append(
          UB.button("Xếp giá", () =>
            UI.confirm("Đã xếp đúng giá và kiểm tra tình trạng?", async () => {
              await UB.api("/api/copies/" + cp.id + "/shelve", "POST", {});
              await refresh();
              await UI.detail(id, staff, refresh);
            }),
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
                  { available: "Sẵn sàng", unavailable: "Ngừng lưu thông" },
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
                  await UB.api("/api/copies/" + cp.id + "/recover", "POST", b);
                  await refresh();
                },
              );
            },
            "secondary",
          ),
        );
    }
    return UI.groupActions(card);
  },
});
UI.labels.reference_only = "Không mượn về nhà";
UI.labels.not_ready = "Chưa sẵn sàng";
UI.labels.overdue = "Quá hạn";
const rerender = () => {
  UI.page = 1;
  if (UI.context) UI.catalog(UI.context.staff, UI.context.extra);
};
// A text input's blur/change must not replace the book button between pointer-down and click.
document.getElementById("filters").addEventListener("change", (e) => {
  if (e.target.matches("select")) rerender();
});
let searchTimer;
document.getElementById("filters").addEventListener("input", (e) => {
  if (!e.target.matches("input")) return;
  clearTimeout(searchTimer);
  searchTimer = setTimeout(rerender, 200);
});
document
  .getElementById("filters")
  .addEventListener("submit", () => clearTimeout(searchTimer));
document.getElementById("resetFilters").onclick = () => {
  document.getElementById("filters").reset();
  rerender();
};
for (const [id, view] of [
  ["gridView", "grid"],
  ["listView", "list"],
])
  document.getElementById(id).onclick = () => {
    UI.view = view;
    for (const [key, mode] of [
      ["gridView", "grid"],
      ["listView", "list"],
    ]) {
      document.getElementById(key).classList.toggle("active", view === mode);
      document
        .getElementById(key)
        .setAttribute("aria-pressed", String(view === mode));
    }
    rerender();
  };
document.querySelectorAll("[data-shelf]").forEach(
  (button) =>
    (button.onclick = () => {
      UI.shelf = button.dataset.shelf;
      document.querySelectorAll("[data-shelf]").forEach((b) => {
        b.classList.toggle("active", b === button);
        b.setAttribute("aria-pressed", String(b === button));
      });
      UI.home();
    }),
);
document.getElementById("heroSearch")?.addEventListener("submit", (e) => {
  e.preventDefault();
  document.getElementById("search").value =
    document.getElementById("heroQuery").value;
  rerender();
  location.hash = "catalog";
});
Shell.busy(document.getElementById("catalog"));

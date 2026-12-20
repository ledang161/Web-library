"use strict";
const basket = new Map();
let user;
function renderBasket() {
  UI.list("basket", [...basket.entries()], ([id, quantity]) => {
    const d = UI.documents.find((d) => d.id === id),
      card = UI.card(d.title, [`Số bản: ${quantity}`]);
    card.classList.add("has-thumbnail");
    card.prepend(UI.cover(d, "thumbnail"));
    card.append(
      UB.button(
        "Bớt một bản",
        () => {
          if (quantity === 1) basket.delete(id);
          else basket.set(id, quantity - 1);
          renderBasket();
        },
        "secondary",
      ),
    );
    return card;
  });
}
function catalog() {
  UI.catalog(false, {
    refresh: load,
    buttons(card, d) {
      if (
        user?.role === "reader" &&
        d.active &&
        d.category !== "reference_only"
      ) {
        const add = UB.button("Thêm vào phiếu", () => {
          basket.set(d.id, (basket.get(d.id) || 0) + 1);
          renderBasket();
          UB.message("Đã thêm vào phiếu.");
        });
        add.disabled = !UI.readerProfile?.profile?.verified;
        if (add.disabled)
          add.title = "Cần cán bộ xác minh nhóm bạn đọc trước khi gửi phiếu.";
        card.append(add);
        card.append(
          UB.button(
            "Đặt trước",
            () =>
              UI.confirm("Đăng ký đặt trước đầu tài liệu này?", async () => {
                await UB.api("/api/reservations", "POST", {
                  document_id: d.id,
                });
                await load();
              }),
            "secondary",
          ),
        );
      }
    },
  });
}
async function load() {
  UI.documents = await UB.api("/api/documents");
  catalog();
  UI.home();
  if (user?.role !== "reader") return;
  const p = await UB.api("/api/profile");
  UI.readerProfile = p;
  catalog();
  UI.home();
  const profile = document.getElementById("profile");
  profile.replaceChildren();
  profile.append(
    UI.card("Thẻ và nhóm bạn đọc", [
      p.profile?.verified
        ? "Đã xác minh: " + UI.groups[p.profile.reader_type]
        : "Chưa xác minh nhóm. Vui lòng liên hệ CBTV cấp thẻ.",
      p.card
        ? `Thẻ ${p.card.code} · ${p.card.status === "active" ? "Hoạt động" : "Bị khóa"} · ${UB.date(p.card.valid_from)}–${UB.date(p.card.valid_until)}`
        : "Chưa có thẻ",
    ]),
  );
  UI.list("requests", await UB.api("/api/requests"), (r) => {
    const card = UI.requestCard(r);
    if (r.status === "pending")
      card.append(
        UB.button(
          "Hủy phiếu",
          () =>
            UI.confirm("Hủy phiếu đang chờ?", async () => {
              await UB.api("/api/requests/" + r.id + "/cancel", "POST", {});
              await load();
            }),
          "danger",
        ),
      );
    return card;
  });
  const loans = await UB.api("/api/loans");
  window.readerLoans = loans;
  const stats = document.getElementById("readerStats");
  stats.replaceChildren();
  const remaining = (l) =>
    l.due_date
      ? Math.round(
          (Date.parse(l.due_date) - Date.parse(UB.session.today)) / 86400000,
        )
      : null;
  for (const [label, count] of [
    ["Chưa thu hồi", loans.filter((l) => !l.closed_at).length],
    [
      "Sắp đến hạn",
      loans.filter(
        (l) =>
          !l.closed_at &&
          remaining(l) !== null &&
          remaining(l) >= 0 &&
          remaining(l) <= 3,
      ).length,
    ],
    ["Quá hạn", loans.filter((l) => l.overdue).length],
    ["Đã hoàn tất", loans.filter((l) => l.closed_at).length],
  ]) {
    const card = UB.el("div", undefined, "stat-item"),
      body = UB.el("div");
    body.append(UB.el("h3", label), UB.el("p", String(count), "stat-value"));
    card.append(body);
    stats.append(card);
  }
  const choice = document.getElementById("loanFilter").value;
  const filtered = loans.filter(
    (l) =>
      choice === "all" ||
      (choice === "active" && !l.closed_at) ||
      (choice === "history" && l.closed_at) ||
      (choice === "overdue" && l.overdue) ||
      (choice === "soon" &&
        !l.closed_at &&
        remaining(l) !== null &&
        remaining(l) >= 0 &&
        remaining(l) <= 3),
  );
  UI.list("loans", filtered, (l) => {
    const card = UI.loanCard(l);
    if (
      l.state === "borrowed" &&
      l.due_date &&
      !l.overdue &&
      l.renewal_count < l.max_renewals
    )
      card.append(
        UB.button("Yêu cầu gia hạn", async () => {
          await UB.api("/api/loans/" + l.id + "/renew", "POST", {});
          UB.message("Đã gửi; CBTV kiểm tra và xác nhận, chưa tự gia hạn.");
          await load();
        }),
      );
    return card;
  });
  UI.list("renewals", await UB.api("/api/renewals"), (r) =>
    UI.card(r.title, [
      UI.labels[r.status],
      r.reason || "",
      r.old_due ? "Hạn cũ: " + UB.date(r.old_due) : "",
      r.new_due ? "Hạn mới: " + UB.date(r.new_due) : "",
      r.processed_at
        ? "Đã xử lý: " + String(r.processed_at)
        : "Đang chờ cán bộ xác nhận",
    ]),
  );
  UI.list("reservations", await UB.api("/api/reservations"), (r) => {
    const card = UI.card(r.title, [
      `${UI.labels[r.status]} · ${r.accession || "Chờ bản"}`,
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
  UI.list("notices", await UB.api("/api/notices"), (n) =>
    UI.card(n.title, [n.body, "Hạn phản hồi: " + UB.date(n.due_response)]),
  );
}
let registering = false;
function setupUser() {
  document.getElementById("tai-khoan").hidden = !!user;
  document.getElementById("adminLink").hidden = !user || user.role === "reader";
  document
    .querySelectorAll("[data-reader-only]")
    .forEach((n) => (n.hidden = user?.role !== "reader"));
  document
    .querySelectorAll("[data-guest-only]")
    .forEach((n) => (n.hidden = !!user));
  if (user && location.pathname === "/login") {
    location.replace(user.role === "reader" ? "/#my-library" : "/admin");
    return true;
  }
  for (const id of [
    "profile",
    "basket",
    "requests",
    "loans",
    "renewals",
    "reservations",
    "notices",
  ])
    document.getElementById(id + "Section").hidden = user?.role !== "reader";
}
document.getElementById("authSwitch").onclick = () => {
  registering = !registering;
  document.getElementById("nameLabel").hidden = !registering;
  document.getElementById("authName").required = registering;
  document.getElementById("authPassword").minLength = registering ? 8 : 1;
  document.getElementById("authSubmit").textContent = registering
    ? "Đăng ký"
    : "Đăng nhập";
  document.getElementById("authSwitch").textContent = registering
    ? "Đã có tài khoản"
    : "Tạo tài khoản";
  document.getElementById("authTitle").textContent = registering
    ? "Đăng ký bạn đọc"
    : "Đăng nhập";
};
document.getElementById("authForm").onsubmit = (e) => {
  e.preventDefault();
  UB.busy(document.getElementById("authSubmit"), async () => {
    await UB.api("/api/auth/" + (registering ? "register" : "login"), "POST", {
      name: document.getElementById("authName").value,
      email: document.getElementById("authEmail").value,
      password: document.getElementById("authPassword").value,
    });
    document.getElementById("authForm").reset();
    user = await UB.init();
    if (setupUser()) return;
    await load();
    UB.message(
      user.role === "reader"
        ? "Đã đăng nhập. Bạn đọc mới cần CBTV xác minh nhóm và cấp thẻ."
        : "Đăng nhập thành công. Bạn có thể mở không gian cán bộ thư viện.",
    );
  });
};
document.getElementById("filters").onsubmit = (e) => {
  e.preventDefault();
  UI.page = 1;
  catalog();
};
document.getElementById("loanFilter").onchange = async (e) => {
  e.target.disabled = true;
  try {
    await load();
  } catch (error) {
    UB.message(error.message, true);
  } finally {
    e.target.disabled = false;
  }
};
document.getElementById("sendRequest").onclick = (e) =>
  UB.busy(e.target, async () => {
    await UB.api("/api/requests", "POST", {
      items: [...basket.entries()].map(([document_id, quantity]) => ({
        document_id,
        quantity,
      })),
      agreement: document.getElementById("agreement").checked,
      note: document.getElementById("requestNote").value,
    });
    basket.clear();
    renderBasket();
    await load();
    UB.message("Đã gửi phiếu. Xem mã phiếu trong lịch sử.");
  });
(async () => {
  try {
    user = await UB.init();
    if (setupUser()) return;
    renderBasket();
    await load();
    document.getElementById("authSubmit").disabled = false;
    Shell.restoreAnchor();
  } catch (e) {
    const root = document.getElementById("catalog");
    root.setAttribute("aria-busy", "false");
    root.replaceChildren(
      Shell.empty("Chưa tải được danh mục", e.message, "circle-alert"),
      UB.button("Thử lại", () => location.reload(), "secondary"),
    );
    UB.message(e.message, true);
  }
})();

"use strict";
window.Dashboard = {
  render(data) {
    const stats = document.getElementById("stats");
    stats.replaceChildren();
    for (const [key, label, icon, warning] of [
      ["documents", "Đầu tài liệu", "library"],
      ["copies", "Bản tài liệu", "book-copy"],
      ["borrowed_copies", "Bản đang được mượn", "book-open"],
      ["available_copies", "Bản sẵn sàng", "circle-check"],
      ["pending", "Phiếu đang chờ", "clipboard-list", true],
      ["overdue", "Khoản quá hạn", "circle-alert", true],
      ["awaiting_shelving", "Bản chờ xếp giá", "archive"],
      ["pending_renewals", "Yêu cầu gia hạn", "calendar-clock"],
      ["active_reservations", "Lượt đặt trước", "bookmark"],
    ]) {
      const card = UB.el(
          "article",
          undefined,
          "stat-item" + (warning ? " warning" : ""),
        ),
        symbol = UB.el("span", undefined, "stat-icon"),
        text = UB.el("div");
      symbol.append(Shell.icon(icon));
      text.append(
        UB.el("h3", label),
        UB.el("p", String(data[key] || 0), "stat-value"),
      );
      card.append(symbol, text);
      stats.append(card);
    }
    const root = document.getElementById("dashboardCharts");
    root.replaceChildren();
    const charts = data.charts;
    root.append(Dashboard.trend(charts.checkouts, charts.returns));
    root.append(
      Dashboard.bars(
        "Tình trạng bản tài liệu",
        "Số bản theo trạng thái hiện tại",
        charts.copies,
        (x) => UI.labels[x.status] || x.status,
      ),
    );
    root.append(
      Dashboard.bars(
        "Danh mục được mượn",
        "Tổng lượt cho mượn đã ghi nhận",
        charts.categories,
        (x) => UI.categories[x.category],
      ),
    );
    root.append(
      Dashboard.bars(
        "Nhóm bạn đọc",
        "Các hồ sơ bạn đọc thực tế trong hệ thống",
        charts.readers,
        (x) => UI.groups[x.reader_type],
      ),
    );
  },
  panel(title, description) {
    const panel = UB.el("article", undefined, "chart-panel");
    panel.append(UB.el("h3", title), UB.el("p", description));
    return panel;
  },
  bars(title, description, rows, label) {
    const panel = Dashboard.panel(title, description),
      max = Math.max(1, ...rows.map((x) => Number(x.count)));
    if (!rows.length)
      panel.append(UB.el("p", "Chưa có dữ liệu để tổng hợp.", "muted"));
    for (const item of rows) {
      const row = UB.el("div", undefined, "chart-row"),
        bar = UB.el("progress");
      bar.max = max;
      bar.value = Number(item.count);
      bar.setAttribute("aria-label", label(item));
      row.append(
        UB.el("span", label(item)),
        UB.el("strong", String(item.count)),
        bar,
      );
      panel.append(row);
    }
    return panel;
  },
  trend(checkouts, returns) {
    const panel = Dashboard.panel(
      "Lưu thông trong 30 ngày",
      "Lượt cho mượn và tiếp nhận trả thực tế theo ngày",
    );
    panel.classList.add("trend-panel");
    const legend = UB.el("div", undefined, "chart-legend");
    for (const [name, kind, count] of [
      ["Cho mượn", "", checkouts.reduce((s, x) => s + Number(x.count), 0)],
      [
        "Tiếp nhận trả",
        "return",
        returns.reduce((s, x) => s + Number(x.count), 0),
      ],
    ]) {
      const item = UB.el("span");
      item.append(
        UB.el("i", undefined, "legend-dot " + kind),
        document.createTextNode(`${name}: ${count}`),
      );
      legend.append(item);
    }
    panel.append(legend);
    if (!checkouts.length && !returns.length) {
      panel.append(
        UB.el("p", "Chưa có phát sinh trong 30 ngày gần đây.", "muted"),
      );
      return panel;
    }
    const ns = "http://www.w3.org/2000/svg",
      svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 760 180");
    svg.setAttribute("class", "trend-chart");
    svg.setAttribute("role", "img");
    svg.setAttribute(
      "aria-label",
      "Biểu đồ lượt cho mượn và tiếp nhận trả thực tế trong 30 ngày. Số liệu đầy đủ ở phần dưới.",
    );
    const max = Math.max(
      1,
      ...checkouts.map((x) => Number(x.count)),
      ...returns.map((x) => Number(x.count)),
    );
    const today = Date.parse(UB.session.today),
      dateAt = (i) =>
        new Date(today - (29 - i) * 86400000).toISOString().slice(0, 10);
    for (const y of [20, 90, 160]) {
      const line = document.createElementNS(ns, "line");
      line.setAttribute("x1", "20");
      line.setAttribute("x2", "740");
      line.setAttribute("y1", y);
      line.setAttribute("y2", y);
      line.setAttribute("stroke", "#e2e8f0");
      svg.append(line);
    }
    for (const [rows, color] of [
      [checkouts, "#2563eb"],
      [returns, "#218872"],
    ]) {
      const map = new Map(
        rows.map((x) => [String(x.day).slice(0, 10), Number(x.count)]),
      );
      const points = Array.from(
        { length: 30 },
        (_, i) =>
          `${20 + (i * 720) / 29},${160 - ((map.get(dateAt(i)) || 0) * 140) / max}`,
      ).join(" ");
      const line = document.createElementNS(ns, "polyline");
      line.setAttribute("points", points);
      line.setAttribute("fill", "none");
      line.setAttribute("stroke", color);
      line.setAttribute("stroke-width", "3");
      line.setAttribute("stroke-linejoin", "round");
      svg.append(line);
    }
    panel.append(svg);
    const details = UB.el("details"),
      summary = UB.el("summary", "Xem số liệu theo ngày");
    details.append(summary);
    for (const [name, rows] of [
      ["Cho mượn", checkouts],
      ["Tiếp nhận trả", returns],
    ])
      for (const row of rows)
        details.append(
          UB.el("p", `${UB.date(row.day)} · ${name}: ${row.count}`),
        );
    panel.append(details);
    return panel;
  },
};

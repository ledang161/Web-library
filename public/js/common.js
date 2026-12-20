"use strict";
const UB = {
  session: null,
  statuses: {
    pending: "Chờ duyệt",
    approved: "Đã duyệt",
    borrowed: "Đang mượn",
    returned: "Đã trả",
    rejected: "Từ chối",
    cancelled: "Đã hủy",
  },
  el(tag, text, className) {
    const n = document.createElement(tag);
    if (text !== undefined) n.textContent = text;
    if (className) n.className = className;
    return n;
  },
  async api(url, method = "GET", data) {
    const headers = {};
    if (data !== undefined) headers["Content-Type"] = "application/json";
    if (method !== "GET") headers["X-CSRF-Token"] = UB.session?.csrfToken || "";
    let r;
    let body;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      r = await fetch(url, {
        method,
        headers,
        signal: controller.signal,
        credentials: "same-origin",
        cache: "no-store",
        body: data === undefined ? undefined : JSON.stringify(data),
      });
      try {
        body = await r.json();
      } catch (error) {
        if (error.name === "AbortError") throw error;
        body = { message: "Máy chủ trả kết quả không hợp lệ." };
        if (r.ok) throw new Error(body.message);
      }
    } catch (error) {
      throw new Error(
        error.name === "AbortError"
          ? "Máy chủ phản hồi quá lâu. Vui lòng thử lại."
          : "Không thể kết nối máy chủ. Vui lòng thử lại.",
      );
    } finally {
      clearTimeout(timeout);
    }
    if (!r.ok) {
      if (r.status === 401 && UB.session?.user) {
        UB.session.user = null;
        window.location.replace("/?session=expired");
      }
      const e = new Error(body.message || "Không thể thực hiện thao tác.");
      e.status = r.status;
      throw e;
    }
    if (body.csrfToken && UB.session) UB.session.csrfToken = body.csrfToken;
    return body;
  },
  message(text, error = false) {
    const box = document.getElementById("message");
    const content = document.getElementById("messageText");
    if (content) content.textContent = text;
    else box.textContent = text;
    box.hidden = false;
    box.classList.toggle("error", error);
    box.setAttribute("role", error ? "alert" : "status");
    const symbol = box.querySelector(".toast-icon");
    if (symbol && window.Shell)
      symbol.replaceChildren(
        Shell.icon(error ? "circle-alert" : "circle-check"),
      );
    clearTimeout(UB.messageTimer);
    if (!error)
      UB.messageTimer = setTimeout(() => {
        box.hidden = true;
      }, 7000);
  },
  async busy(button, action) {
    const children = [...button.childNodes];
    button.disabled = true;
    button.textContent = "Đang xử lý...";
    if (window.Shell) {
      const spinner = Shell.icon("refresh-cw");
      spinner.classList.add("spinning");
      button.prepend(spinner);
    }
    try {
      return await action();
    } catch (e) {
      UB.message(e.message, true);
      return null;
    } finally {
      button.disabled = false;
      button.replaceChildren(...children);
    }
  },
  confirm(text) {
    return new Promise((resolve) => {
      const d = document.getElementById("confirmDialog");
      document.getElementById("confirmText").textContent = text;
      const finish = (value) => {
        d.close();
        resolve(value);
      };
      document.getElementById("confirmYes").onclick = () => finish(true);
      document.getElementById("confirmNo").onclick = () => finish(false);
      d.oncancel = (e) => {
        e.preventDefault();
        finish(false);
      };
      d.showModal();
      document.getElementById("confirmNo").focus();
    });
  },
  badge(status) {
    return UB.el(
      "span",
      UB.statuses[status] || status,
      "status-badge status-" +
        (Object.hasOwn(UB.statuses, status) ? status : "unknown"),
    );
  },
  date(value) {
    if (!value) return "";
    const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
    return match ? `${match[3]}/${match[2]}/${match[1]}` : "";
  },
  button(text, handler, className = "") {
    const b = UB.el("button", text, className);
    b.type = "button";
    b.addEventListener("click", () => UB.busy(b, () => handler(b)));
    return b;
  },
  async init() {
    UB.session = await UB.api("/api/auth/me");
    const user = UB.session.user;
    document
      .querySelectorAll("[data-reader-only]")
      .forEach((n) => (n.hidden = user?.role !== "reader"));
    document
      .querySelectorAll("[data-guest-only]")
      .forEach((n) => (n.hidden = !!user));
    document.getElementById("currentUser").textContent = user
      ? `${user.name} · ${user.role === "admin" ? "Admin" : user.role === "librarian" ? "CBTV" : "Bạn đọc"}`
      : "";
    const logout = document.getElementById("logout");
    logout.hidden = !user;
    logout.onclick = () =>
      UB.busy(logout, async () => {
        await UB.api("/api/auth/logout", "POST", {});
        window.location.href = "/";
      });
    return user;
  },
};

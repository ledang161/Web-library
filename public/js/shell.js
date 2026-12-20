"use strict";
window.Shell = {
  restoreAnchor() {
    const target = document.getElementById(location.hash.slice(1));
    if (!target) return;
    if (target.tagName === "DETAILS") target.open = true;
    target.scrollIntoView({ block: "start" });
  },
  icon(name) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "icon");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.7");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    const use = document.createElementNS(svg.namespaceURI, "use");
    use.setAttribute("href", "/assets/icons/sprite.svg#" + name);
    svg.append(use);
    return svg;
  },
  empty(
    title = "Chưa có dữ liệu",
    description = "Thông tin sẽ hiển thị tại đây khi có phát sinh.",
    icon = "book-open",
  ) {
    const box = UB.el("div", undefined, "empty-state");
    box.append(Shell.icon(icon), UB.el("h3", title), UB.el("p", description));
    return box;
  },
  busy(root, count = 3) {
    root.setAttribute("aria-busy", "true");
    root.replaceChildren();
    for (let i = 0; i < count; i++) {
      const skeleton = UB.el("div", undefined, "skeleton-card");
      skeleton.setAttribute("aria-hidden", "true");
      root.append(skeleton);
    }
  },
  bootstrap() {
    document
      .querySelectorAll("[data-icon]")
      .forEach((n) => n.prepend(Shell.icon(n.dataset.icon)));
    const toggle = document.getElementById("menuToggle"),
      drawer = document.getElementById("navDrawer");
    if (toggle && drawer) {
      const source =
        document.querySelector(".sidebar nav") ||
        document.querySelector(".primary-nav");
      const links = source.cloneNode(true);
      links.removeAttribute("aria-label");
      links.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
      links
        .querySelectorAll("a")
        .forEach((a) => a.addEventListener("click", () => drawer.close()));
      document.getElementById("drawerLinks").append(links);
      toggle.onclick = () => {
        drawer.showModal();
        toggle.setAttribute("aria-expanded", "true");
      };
      drawer.addEventListener("close", () => {
        toggle.setAttribute("aria-expanded", "false");
        toggle.focus();
      });
      document.getElementById("closeDrawer").onclick = () => drawer.close();
    }
    document
      .getElementById("passwordToggle")
      ?.addEventListener("click", (e) => {
        const input = document.getElementById("authPassword"),
          show = input.type === "password";
        input.type = show ? "text" : "password";
        e.currentTarget.setAttribute(
          "aria-label",
          show ? "Ẩn mật khẩu" : "Hiện mật khẩu",
        );
        e.currentTarget.setAttribute("aria-pressed", String(show));
        e.currentTarget.replaceChildren(Shell.icon(show ? "eye-off" : "eye"));
      });
    document
      .getElementById("dismissMessage")
      ?.addEventListener(
        "click",
        () => (document.getElementById("message").hidden = true),
      );
    if (location.pathname === "/login")
      document.body.classList.add("auth-route");
    const current = () => {
      const hash = location.hash || "#overview";
      document.querySelectorAll(".sidebar a,.primary-nav a").forEach((a) => {
        const active = a.getAttribute("href") === hash;
        a.classList.toggle("active", active);
        if (active) a.setAttribute("aria-current", "location");
        else a.removeAttribute("aria-current");
      });
      document
        .getElementById("breadcrumbCurrent")
        ?.replaceChildren(
          document.createTextNode(
            document.querySelector(".sidebar a.active")?.textContent.trim() ||
              "Tổng quan",
          ),
        );
    };
    window.addEventListener("hashchange", current);
    current();
    document.addEventListener("click", (e) => {
      const a = e.target.closest('a[href^="#"]');
      if (a) {
        const target = document.getElementById(a.hash.slice(1));
        if (target?.tagName === "DETAILS") target.open = true;
      }
    });
    if (location.hash)
      requestAnimationFrame(() =>
        document.getElementById(location.hash.slice(1))?.scrollIntoView(),
      );
  },
};
Shell.bootstrap();

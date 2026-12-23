// Arcula landing page: copy buttons, the network switches and the screen viewer.
// The page works without it; this only adds the interactions.
(() => {
  const status = document.querySelector("[data-copy-status]");

  // The text a Copy button puts on the clipboard: the block without its comments and
  // without the lines marked .nocopy (steps that must wait, like `docker compose up`).
  const copyText = (code) => {
    const clone = code.cloneNode(true);
    for (const skip of clone.querySelectorAll(".c, .nocopy")) skip.remove();
    return clone.textContent
      .split("\n")
      .filter((line) => line.trim() !== "")
      .join("\n");
  };

  // Clipboard API first; on an http page or an old browser, a hidden textarea.
  const writeClipboard = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.append(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      return ok;
    }
  };

  for (const button of document.querySelectorAll("[data-copy]")) {
    button.addEventListener("click", async () => {
      const code = button.closest("[data-copy-block]").querySelector("code");
      if (!(await writeClipboard(copyText(code)))) return;
      button.textContent = button.dataset.done;
      button.dataset.state = "done";
      if (status) status.textContent = button.dataset.done;
      setTimeout(() => {
        button.textContent = button.dataset.label;
        delete button.dataset.state;
        if (status) status.textContent = "";
      }, 1800);
    });
  }

  // The four outside services. Turning one on draws its whole path, from the Arcula box
  // through the switch to where the data goes.
  const caption = document.querySelector("[data-caption]");
  const local = document.querySelector("[data-local]");
  const order = ["ai", "email", "offsite", "drive"];
  const on = new Set();
  let last = null;
  const describe = () => {
    if (on.size === 0) caption.textContent = caption.dataset.none;
    else caption.textContent = caption.dataset[on.has(last) ? last : order.find((s) => on.has(s))];
  };
  for (const button of document.querySelectorAll("[data-switch]")) {
    button.addEventListener("click", () => {
      const service = button.dataset.switch;
      const next = button.getAttribute("aria-checked") !== "true";
      button.setAttribute("aria-checked", String(next));
      if (service === "ai") {
        // AI is a choice: lit, it shows the local model (Ollama, inside the fence);
        // the hosted model outside stays dashed as the alternative.
        button.closest("li").classList.toggle("alt", next);
        document.querySelector('[data-lead="local"]')?.classList.toggle("on", next);
        local?.classList.toggle("on", next);
      } else {
        button.closest("li").classList.toggle("on", next);
        document.querySelector(`[data-lead="${service}"]`)?.classList.toggle("on", next);
        document.querySelector(`[data-out="${service}"]`)?.classList.toggle("on", next);
      }
      if (next) on.add(service);
      else on.delete(service);
      last = next ? service : last;
      describe();
    });
  }

  // Screen viewer: the tabs swap the laptop shot, and the phone shot where one exists.
  const viewer = document.querySelector("[data-viewer]");
  if (viewer) {
    const tabs = [...viewer.querySelectorAll("[role=tab]")];
    const panel = viewer.querySelector("[role=tabpanel]");
    const desk = viewer.querySelector(".desk");
    const phone = viewer.querySelector(".phone");
    const phoneShots = new Set(["dashboard", "transactions"]);
    const swap = (img, src) => {
      if (img.getAttribute("src") === src) return;
      img.classList.add("swap");
      const next = new Image();
      next.onload = () => {
        img.src = src;
        img.classList.remove("swap");
      };
      next.onerror = () => img.classList.remove("swap");
      next.src = src;
    };
    const select = (tab) => {
      for (const t of tabs) {
        const selected = t === tab;
        t.setAttribute("aria-selected", String(selected));
        t.tabIndex = selected ? 0 : -1;
      }
      panel.setAttribute("aria-labelledby", tab.id);
      const shot = tab.dataset.shot;
      swap(desk, `${desk.dataset.base}${shot}.webp`);
      swap(phone, `${phone.dataset.base}${phoneShots.has(shot) ? shot : "dashboard"}.webp`);
    };
    tabs.forEach((tab, i) => {
      tab.addEventListener("click", () => select(tab));
      tab.addEventListener("keydown", (event) => {
        const target = {
          ArrowRight: tabs[(i + 1) % tabs.length],
          ArrowLeft: tabs[(i - 1 + tabs.length) % tabs.length],
          Home: tabs[0],
          End: tabs[tabs.length - 1],
        }[event.key];
        if (!target) return;
        event.preventDefault();
        target.focus();
        select(target);
      });
    });
  }
})();

(function () {
  "use strict";

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function initIcons() {
    if (window.lucide) {
      window.lucide.createIcons();
    }
  }

  function formatRupiah(value) {
    return "Rp " + new Intl.NumberFormat("id-ID").format(value);
  }

  function animateCount(el) {
    const target = Number(el.dataset.count || 0);
    if (!target) return;
    if (reduceMotion) {
      el.textContent = formatRupiah(target);
      return;
    }

    const duration = 1100;
    const started = performance.now();
    const prefix = el.dataset.countPrefix || "Rp ";

    function frame(now) {
      const progress = Math.min(1, (now - started) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const value = Math.round((target * eased) / 500) * 500;
      el.textContent = prefix + new Intl.NumberFormat("id-ID").format(value);
      if (progress < 1) {
        requestAnimationFrame(frame);
      } else {
        el.textContent = prefix + new Intl.NumberFormat("id-ID").format(target);
      }
    }

    requestAnimationFrame(frame);
  }

  function revealBars() {
    requestAnimationFrame(function () {
      document.querySelectorAll(".chart-bar, .progress-fill").forEach(function (el, index) {
        window.setTimeout(function () {
          el.classList.add("is-ready");
        }, Math.min(index * 45, 380));
      });
    });
  }

  let toastTimer;
  function toast(message, iconName) {
    let host = document.querySelector(".toast-host");
    if (!host) {
      host = document.createElement("div");
      host.className = "toast-host";
      host.setAttribute("role", "status");
      host.setAttribute("aria-live", "polite");
      document.body.appendChild(host);
    }

    host.innerHTML = "";
    const el = document.createElement("div");
    el.className = "toast";
    el.innerHTML = '<i data-lucide="' + (iconName || "check") + '" class="h-4 w-4 shrink-0 text-brand-200"></i><span></span>';
    el.querySelector("span").textContent = message;
    host.appendChild(el);
    initIcons();

    requestAnimationFrame(function () {
      el.classList.add("is-show");
    });

    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      el.classList.remove("is-show");
      window.setTimeout(function () {
        el.remove();
      }, 300);
    }, 3200);
  }

  function printSlip() {
    toast("Pilih “Simpan sebagai PDF” pada dialog cetak.", "file-down");
    window.setTimeout(function () {
      window.print();
    }, 650);
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      toast("NIP disalin ke papan klip.", "copy");
    } catch (error) {
      toast("NIP: " + text, "copy");
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    initIcons();

    document.querySelectorAll("[data-count]").forEach(animateCount);
    revealBars();

    document.querySelectorAll("[data-print]").forEach(function (btn) {
      btn.addEventListener("click", function (event) {
        event.preventDefault();
        event.stopPropagation();
        printSlip();
      });
    });

    if (new URLSearchParams(window.location.search).get("print") === "1") {
      window.setTimeout(function () {
        toast("Pilih “Simpan sebagai PDF” pada dialog cetak.", "file-down");
        window.setTimeout(function () {
          window.print();
        }, 650);
      }, 450);
    }

    document.querySelectorAll("[data-copy]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        copyText(btn.dataset.copy);
      });
    });

    document.querySelectorAll("[data-toast]").forEach(function (btn) {
      btn.addEventListener("click", function (event) {
        if (btn.tagName === "A") {
          event.preventDefault();
        }
        toast(btn.dataset.toast, btn.dataset.toastIcon);
      });
    });

    document.querySelectorAll('[role="switch"][data-pref]').forEach(function (sw) {
      const key = "etpp-pref-" + sw.dataset.pref;
      const saved = window.localStorage.getItem(key);
      if (saved !== null) {
        sw.setAttribute("aria-checked", saved);
      }
      sw.addEventListener("click", function () {
        const next = sw.getAttribute("aria-checked") === "true" ? "false" : "true";
        sw.setAttribute("aria-checked", next);
        window.localStorage.setItem(key, next);
      });
    });

    document.querySelectorAll("[data-toggle-password]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const input = document.getElementById(btn.dataset.togglePassword);
        if (!input) return;
        const show = input.type === "password";
        input.type = show ? "text" : "password";
        btn.setAttribute("aria-label", show ? "Sembunyikan PIN" : "Tampilkan PIN");
        btn.innerHTML = '<i data-lucide="' + (show ? "eye-off" : "eye") + '" class="h-4 w-4"></i>';
        initIcons();
      });
    });

    const loginForm = document.querySelector("[data-login-form]");
    if (loginForm) {
      loginForm.addEventListener("submit", function (event) {
        event.preventDefault();
        const btn = loginForm.querySelector('button[type="submit"]');
        if (btn) {
          btn.disabled = true;
          btn.innerHTML =
            '<span class="inline-flex items-center gap-2"><svg class="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="3" opacity=".25"></circle><path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" stroke-width="3" stroke-linecap="round"></path></svg>Memverifikasi…</span>';
        }
        window.setTimeout(function () {
          window.location.href = "beranda.html";
        }, 850);
      });
    }

    document.querySelectorAll("[data-sso-login]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (btn.dataset.busy === "true") return;
        btn.dataset.busy = "true";
        btn.disabled = true;
        toast("Mengalihkan ke SSO Kabupaten Gorontalo…", "shield-check");
        const label = btn.querySelector("[data-sso-text]");
        if (label) label.textContent = "Menghubungkan…";
        window.setTimeout(function () {
          window.location.href = "beranda.html";
        }, 900);
      });
    });

    document.querySelectorAll("[data-demo-entry]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        toast("Membuka sesi demo…", "fingerprint");
        window.setTimeout(function () {
          window.location.href = "beranda.html";
        }, 700);
      });
    });

    document.querySelectorAll("[data-dialog-open]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const dialog = document.getElementById(btn.dataset.dialogOpen);
        if (dialog && typeof dialog.showModal === "function") {
          dialog.showModal();
        }
      });
    });

    document.querySelectorAll("[data-dialog-close]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const dialog = btn.closest("dialog");
        if (dialog) dialog.close();
      });
    });

    document.querySelectorAll("dialog").forEach(function (dialog) {
      dialog.addEventListener("click", function (event) {
        if (event.target === dialog) dialog.close();
      });
    });

    const filterButtons = document.querySelectorAll("[data-filter]");
    if (filterButtons.length) {
      filterButtons.forEach(function (btn) {
        btn.addEventListener("click", function () {
          const filter = btn.dataset.filter;
          filterButtons.forEach(function (other) {
            const active = other === btn;
            other.setAttribute("aria-pressed", active ? "true" : "false");
          });

          let visible = 0;
          document.querySelectorAll("[data-month]").forEach(function (row) {
            const show = filter === "all" || row.dataset.kind === filter;
            row.hidden = !show;
            if (show) visible += 1;
          });

          const empty = document.getElementById("history-empty");
          if (empty) empty.hidden = visible !== 0;

          const count = document.getElementById("history-count");
          if (count) count.textContent = visible + " periode";
        });
      });
    }
  });

  window.addEventListener("load", initIcons);
})();

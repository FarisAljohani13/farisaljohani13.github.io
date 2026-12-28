(() => {
  const API_URL = "https://farislearns.com/api/stats";
  const scriptEl = document.currentScript;
  const projectId = (scriptEl?.dataset.project || "home").trim();
  const mode = scriptEl?.dataset.mode || "project"; // "total" للصفحة الرئيسية أو "project" للمشاريع

  // تنسيق الوقت (بالساعات والدقائق أو الثواني)
  function formatDuration(totalSeconds) {
    const sec = Math.max(0, Math.floor(Number(totalSeconds) || 0));
    const hours = Math.floor(sec / 3600);
    const minutes = Math.floor((sec % 3600) / 60);
    const seconds = sec % 60;

    if (hours > 0) return `${hours} س ${minutes} د`;
    if (minutes > 0) return `${minutes} د ${seconds} ث`;
    return `${seconds} ث`;
  }

  // تحديث الأرقام في الصفحة
  function renderStats(data) {
    const visitsEl = document.getElementById("stat-visits");
    const timeEl = document.getElementById("stat-time");

    if (mode === "total" && data?.total) {
      if (visitsEl) visitsEl.textContent = Number(data.total.visits).toLocaleString("en-US");
      if (timeEl) timeEl.textContent = formatDuration(data.total.total_seconds);
    } else if (data?.visits !== undefined) {
      if (visitsEl) visitsEl.textContent = Number(data.visits).toLocaleString("en-US");
      if (timeEl) timeEl.textContent = formatDuration(data.total_seconds);
    }
  }

  // إرسال البيانات للـ Worker
  function sendStats(payload, useBeacon = false) {
    const body = JSON.stringify({ project_id: projectId, ...payload });
    if (useBeacon && navigator.sendBeacon) {
      navigator.sendBeacon(API_URL, new Blob([body], { type: "application/json" }));
      return Promise.resolve();
    }
    return fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => {});
  }

  // 1) جلب الإحصائيات الحالية وعرضها
  const getUrl = mode === "total" ? API_URL : `${API_URL}?project=${encodeURIComponent(projectId)}`;
  fetch(getUrl)
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (data) renderStats(data);
    })
    .catch(() => {});

  // 2) احتساب الزيارة مرة واحدة لكل جلسة (لا تزيد مع تحديث الصفحة F5)
  const sessionKey = `faris_visited_${projectId}`;
  if (!sessionStorage.getItem(sessionKey)) {
    sessionStorage.setItem(sessionKey, "1");
    sendStats({ visit: true, seconds: 0 }).then(() => {
      fetch(getUrl)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data) renderStats(data);
        })
        .catch(() => {});
    });
  }

  // 3) قياس الوقت الفعلي فقط طالما التبويب مفتوح وظاهر
  let activeStart = document.visibilityState === "visible" ? Date.now() : null;

  function flushTime() {
    if (activeStart === null) return;
    const elapsedSec = Math.floor((Date.now() - activeStart) / 1000);
    activeStart = document.visibilityState === "visible" ? Date.now() : null;
    if (elapsedSec >= 3) {
      sendStats({ visit: false, seconds: elapsedSec }, true);
    }
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      flushTime();
    } else if (activeStart === null) {
      activeStart = Date.now();
    }
  });

  window.addEventListener("pagehide", flushTime);
})();
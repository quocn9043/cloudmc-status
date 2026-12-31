import { report } from "./report.js";
import { origin } from "./config.js";
import { icon, sprite } from "./icons.js";

const $ = (s) => document.querySelector(s);
const names = {
  web: "Website",
  network: "Máy chủ CloudMC",
  smp: "SMP",
  sky: "SkyBlock",
  practice: "Practice",
  lobby: "Lobby",
};
const images = Object.fromEntries(
  Object.keys(names).map((id) => [id, sprite(id)]),
);
const periods = { "1h": 60, "24h": 1440, "7d": 10080, "30d": 43200 };
const states = {
  ok: "Hoạt động",
  down: "Ngoại tuyến",
  none: "Chưa rõ",
  partial: "Gián đoạn",
};
const format = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});
const day = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  day: "2-digit",
  month: "2-digit",
});
const date = (t) => day.format(t) + " · " + format.format(t);
const percent = (up, total) =>
  !total
    ? "—"
    : up === total
      ? "100%"
      : Math.min(99.99, (100 * up) / total).toFixed(2) + "%";
const tone = (b) =>
  !b?.total ? "none" : !b.up ? "down" : b.up === b.total ? "ok" : "partial";
const params = new URLSearchParams(location.search);
const page = Object.hasOwn(names, params.get("service"))
  ? params.get("service")
  : null;
if (page) document.title = names[page] + " · CloudMC Status";
let range = Object.hasOwn(periods, params.get("range"))
    ? params.get("range")
    : "1h",
  snapshot,
  groupOpen = location.hash === "#servers",
  request,
  offline = false;
function theme(light) {
  document.documentElement.classList.toggle("light", light);
  $("#theme").innerHTML = icon(light ? "moon" : "sun");
  localStorage.setItem("theme", light ? "light" : "dark");
}
theme(localStorage.getItem("theme") === "light");
$("#theme").onclick = () =>
  theme(!document.documentElement.classList.contains("light"));
document
  .querySelectorAll("[data-icon]")
  .forEach((el) => (el.innerHTML = icon(el.dataset.icon)));

function tip(id, i) {
  const bar = snapshot.services.find((s) => s.id === id).bars[i];
  const start =
    (snapshot.start ?? snapshot.now - periods[range] * 60000) +
    i * periods[range] * 1000;
  return (
    date(start) +
    " – " +
    date(Math.min(snapshot.now, start + periods[range] * 1000)) +
    "\n" +
    (bar?.total
      ? `${bar.up}/${bar.total} lần thành công · ${percent(bar.up, bar.total)}`
      : "Chưa có dữ liệu đã xác minh") +
    (bar?.unknown ? "\n" + bar.unknown + " lượt chưa xác minh" : "")
  );
}
function render() {
  const { services, now, interval } = snapshot;
  const focused = document.activeElement?.dataset?.id;
  const stale =
    offline ||
    !services[0].last ||
    Date.now() - services[0].last.time > interval * 2500;
  const online = services.filter((s) => s.last?.ok === 1).length;
  const unknown = stale || services.some((s) => s.last?.ok == null);
  const outage = !stale && services.some((s) => s.last?.ok === 0);
  const good = !unknown && online === services.length;
  $("#signal").className =
    "signal " + (good ? "ok" : outage ? "partial" : "none");
  $("#signal").innerHTML = icon(good ? "check" : outage ? "alert" : "time");
  $("#headline").textContent = offline
    ? "Mất kết nối với bộ đo"
    : unknown && !outage
      ? stale
        ? "Đang chờ dữ liệu mới"
        : "Một số dịch vụ chưa xác minh"
      : good
        ? "Hệ thống hoạt động ổn định"
        : "Một số dịch vụ bị gián đoạn";
  $("#count").textContent = stale
    ? "CloudMC Network"
    : online +
      "/" +
      services.length +
      " dịch vụ hoạt động" +
      (unknown
        ? " · " + services.filter((s) => s.last?.ok == null).length + " chưa rõ"
        : "");
  $("#updated").textContent = services[0].last
    ? "Cập nhật lúc " + format.format(services[0].last.time)
    : "Chưa có dữ liệu";
  $("#cadence").textContent = "GMT+7 · Kiểm tra mỗi " + interval + " giây";
  const label = $('[data-range="' + range + '"]').textContent + " qua";
  if (!page) $("#period").textContent = "Lịch sử hoạt động · " + label;
  $("#window").textContent = label;
  const children = services.filter((s) => s.id !== "web" && s.id !== "network");
  const roots = services.filter((s) => s.id === "web" || s.id === "network");
  const detailURL = (id) => "?service=" + id + "&range=" + range;
  function row(s, child = false) {
    const { id, last, bars, up, total } = s;
    const sparse = (s.unknown || 0) > total;
    const group = id === "network";
    const expanded = group && groupOpen;
    const tag = group ? "button" : "a";
    const status = stale || last?.ok == null ? "none" : last.ok ? "ok" : "down";
    const state =
      group && status === "ok" && children.some((c) => c.last?.ok === 0)
        ? "partial"
        : group && status === "ok" && children.some((c) => c.last?.ok == null)
          ? "none"
          : status;
    const history = bars.map((b) => `<i class="${tone(b)}"></i>`).join("");
    return `<${tag} class="row grid ${state} ${child ? "sub" : ""}" data-id="${id}" ${group ? `aria-expanded="${expanded}"` : `href="${detailURL(id)}"`}>
    <span class="service">${images[id]}<span><b>${names[id]}</b><small>${!stale && last?.reason === "confirming" ? "Đang kiểm tra lại" : group && status === "ok" && state === "none" ? "Còn cụm chưa rõ" : states[state]}${group ? `<span>· ${children.length} máy chủ con</span>` : ""}</small></span></span>
    <span class="timeline"><span class="history" aria-hidden="true">${history}</span></span>
    <span class="percent ${state === "none" || sparse ? "none" : tone({ up, total })}" title="${sparse ? "Đa số lượt đo chưa xác minh" : "Tính trên " + total + " lượt đã xác minh"}">${sparse ? "—" : percent(up, total)}</span><span class="arrow">${icon("arrow")}</span></${tag}>
    ${expanded ? `<a href="${detailURL(id)}" class="gateway" id="network-chart">Xem chi tiết cổng kết nối ${icon("arrow")}</a>` : ""}
    ${group && expanded ? `<div role="group" aria-label="Máy chủ con" class="children">${children.map((c) => row(c, true)).join("")}</div>` : ""}`;
  }
  if (page) {
    report({
      service: services.find((s) => s.id === page),
      range,
      snapshot,
      stale,
      date,
      format,
      percent,
      states,
      tone,
      images,
      names,
      tip,
      label,
      periods,
    });
  } else $("#list").innerHTML = roots.map((s) => row(s)).join("");
  if (focused) $('[data-id="' + focused + '"]')?.focus({ preventScroll: true });
  const events = services
    .filter((s) => !page || s.id === page)
    .flatMap((s) => s.events.map((e) => ({ ...e, id: s.id })))
    .sort((a, b) => b.time - a.time);
  $("#incidents").innerHTML =
    events
      .map(
        (e) =>
          `<div class="entry ${e.ok ? "ok" : "down"}"><b>${!page && !groupOpen && children.some((c) => c.id === e.id) ? "Máy chủ con CloudMC" : names[e.id]} · ${e.ok ? "Đã khôi phục" : "Mất kết nối"}</b><span>${date(e.time)}</span></div>`,
      )
      .join("") ||
    ((
      page
        ? stale || services.find((s) => s.id === page)?.last?.ok == null
        : unknown
    )
      ? "Chưa đủ dữ liệu để xác nhận trạng thái."
      : "Chưa ghi nhận sự cố trong thời gian đã theo dõi.");
}
async function load() {
  request?.abort();
  const controller = (request = new AbortController());
  $("#refresh").disabled = true;
  try {
    const res = await fetch(
      origin +
        "/api/status?range=" +
        range +
        (range === "1h" ? "&view=" + (page || "overview") : ""),
      {
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]),
        cache: "no-store",
      },
    );
    if (!res.ok) throw Error("HTTP " + res.status);
    const next = await res.json();
    if (controller.signal.aborted) return;
    snapshot = next;
    offline = false;
  } catch (e) {
    if (controller.signal.aborted) return;
    offline = true;
    snapshot ??= {
      now: Date.now(),
      interval: 30,
      services: Object.keys(names).map((id) => ({
        id,
        bars: Array(60).fill(null),
        events: [],
        total: 0,
        up: 0,
      })),
    };
  } finally {
    if (!controller.signal.aborted) $("#refresh").disabled = false;
  }
  $("#tip").hidden = true;
  render();
  if (!offline && !snapshot.services[0].last)
    setTimeout(() => {
      if (!snapshot?.services[0].last && !offline) load();
    }, 3000);
}
function choose(key) {
  if (range !== key) snapshot = null;
  range = key;
  const url = new URL(location.href);
  url.searchParams.set("range", range);
  history.replaceState(null, "", url);
  document
    .querySelectorAll("[data-range]")
    .forEach((el) => el.setAttribute("aria-pressed", key === el.dataset.range));
  load();
}
$("#ranges").onclick = (e) => {
  if (e.target.dataset.range) choose(e.target.dataset.range);
};
$("#list").onclick = (e) => {
  if (!e.target.closest("button.row") || !snapshot) return;
  groupOpen = !groupOpen;
  const url = new URL(location.href);
  url.hash = groupOpen ? "servers" : "";
  history.replaceState(null, "", url);
  $("#tip").hidden = true;
  render();
};
$("#list").onpointermove = (e) => {
  const el = e.target.closest(".history i"),
    box = $("#tip");
  if (!el || !snapshot || e.pointerType === "touch") {
    box.hidden = true;
    return;
  }
  box.textContent = tip(
    el.closest("[data-id]").dataset.id,
    [...el.parentNode.children].indexOf(el),
  );
  box.hidden = false;
  box.style.left =
    Math.max(5, Math.min(e.clientX - 100, innerWidth - box.offsetWidth - 6)) +
    "px";
  box.style.top = Math.max(6, e.clientY - box.offsetHeight - 14) + "px";
};
$("#list").onpointerleave = () => ($("#tip").hidden = true);
$("#refresh").onclick = load;
choose(range);
setInterval(() => {
  if (!document.hidden) load();
}, 30000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) load();
});

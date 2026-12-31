const $ = (s) => document.querySelector(s);
const labels = {
  ms: "Thời gian phản hồi",
  ping: "Ping trung bình người chơi",
  cpu: "CPU tiến trình",
};
let metric = "ms";
export function report(ctx) {
  const {
    service: s,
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
    label,
    periods,
  } = ctx;
  const { last, id, bars, up, total, enabled = [] } = s;
  const state = stale || last?.ok == null ? "none" : last.ok ? "ok" : "down";
  const active = state === "ok";
  const oldFocus = document.activeElement?.id;
  document.body.classList.add("report");
  $("#headline").textContent = names[id];
  $("#signal").innerHTML = images[id];
  $("#signal").className = "signal tile";
  $("#count").innerHTML =
    `<b class="${state}">${stale ? "Dữ liệu chưa cập nhật" : state === "none" ? "Chưa xác minh" : states[state]}</b>`;
  $("#updated").textContent = last
    ? "Lần đo cuối " + format.format(last.time)
    : "Chờ lượt đo đầu tiên";
  if (!$("#back")) {
    $(".hero").insertAdjacentHTML(
      "beforebegin",
      '<a id="back">← Trở về tổng quan</a>',
    );
    $(".headings").remove();
    $(".legend").remove();
    $(".toolbar h2").textContent = "Chi tiết hoạt động";
  }
  $("#back").href = "./?range=" + range + (id === "web" ? "" : "#servers");
  const raw = range === "1h" && s.recent?.length;
  const start = snapshot.start ?? snapshot.now - periods[range] * 60000;
  const width = periods[range] * 1000;
  const samples = raw
    ? s.recent
    : bars.map((b, i) => ({ ...b, time: start + i * width }));
  const options = Object.keys(labels).filter(
    (k) =>
      k === "ms" || (enabled.includes(k) && samples.some((r) => r[k] != null)),
  );
  if (!options.includes(metric)) metric = "ms";
  const unit = metric === "cpu" ? "%" : " ms";
  const stats = [
    [
      "Uptime · " + label,
      s.unknown > total ? "—" : percent(up, total),
      tone(s),
    ],
    [
      last?.source === "vn-observer"
        ? id === "web"
          ? "HTTP · Việt Nam"
          : "Phản hồi · Việt Nam"
        : ["globalping", "vn-http"].includes(last?.source)
          ? "HTTP · Việt Nam"
          : "Phản hồi hiện tại",
      active && last.ms != null ? last.ms + " ms" : "—",
    ],
    ["Lượt thành công", up + " / " + total],
    ["Tần suất kiểm tra", snapshot.interval + " giây"],
  ];
  if (s.unknown) stats.push(["Lượt chưa xác minh", String(s.unknown)]);
  for (const key of enabled)
    if (active && last[key] != null)
      stats.push([
        labels[key] || "Người chơi",
        last[key] + (key === "cpu" ? "%" : key === "ping" ? " ms" : ""),
      ]);
  const regional =
    !stale && last?.vnAt
      ? "Điểm đo Việt Nam · " +
        date(last.vnAt) +
        " (GMT+7) · " +
        (last.vnOK === 1
          ? "Phản hồi " + last.vnMs + " ms"
          : "Chưa kết nối được")
      : "";
  const notice = stale
    ? "Không có dữ liệu mới từ bộ đo."
    : state === "none"
      ? last?.reason === "tcp-only"
        ? "Cổng TCP phản hồi sau " +
          last.tcpMs +
          " ms. Chưa xác minh được giao thức Minecraft, lượt này được loại khỏi uptime."
        : last?.reason === "confirming"
          ? "Đang kiểm tra lại kết nối. Lượt đầu chưa tính là gián đoạn."
          : last?.reason === "HTTP 403"
            ? "Điểm đo bên ngoài nhận HTTP 403. Chưa đủ dữ liệu để kết luận website ngừng hoạt động."
            : "Chưa xác minh được kết nối từ Việt Nam. Lượt này không tính vào uptime."
      : last?.source === "vn-observer"
        ? id === "web"
          ? "Đo thời gian phản hồi HTTPS từ Việt Nam."
          : "Đo thời gian phản hồi Minecraft từ Việt Nam. Ping người chơi được thống kê riêng."
        : last?.source === "globalping"
          ? "Globalping nhận phản hồi HTTP thành công từ Việt Nam."
          : last?.source === "vn-http"
            ? "Check-Host tại TP.HCM nhận được phản hồi HTTP của website."
            : last?.source === "mcsrvstat"
              ? "Đã xác nhận kết nối Minecraft qua nguồn dự phòng. Lượt này không có số đo thời gian phản hồi."
              : "";
  const backup =
    !stale && last?.backup
      ? last.backup === "unavailable"
        ? "mcsrvstat.us chưa trả về dữ liệu hợp lệ."
        : "mcsrvstat.us · " +
          date(last.backupAt) +
          " (GMT+7) · " +
          (last.backup === "reachable"
            ? "Kết nối thành công ở thời điểm này."
            : "Không kết nối được. Kết quả này không tự xác nhận máy chủ ngoại tuyến.")
      : "";
  $("#list").innerHTML =
    `<div class="stats">${stats.map(([k, v, t]) => `<div><span>${k}</span><strong class="${t || ""}">${v}</strong></div>`).join("")}</div>
  ${notice ? `<p class="notice">${notice}</p>` : ""}
  ${regional ? `<p class="notice fallback">${regional}</p>` : ""}
  ${s.unknown > total ? '<p class="notice fallback">Đa số lượt đo chưa xác minh được nên chưa hiển thị tỷ lệ uptime.</p>' : ""}
  ${backup ? `<p class="notice fallback">${backup}</p>` : ""}
  <section class="trends" data-id="${id}">
   <div class="entry"><b>Lịch sử hoạt động</b><span>${label}</span></div>
   <div class="history">${bars.map((b) => `<i class="${tone(b)}"></i>`).join("")}</div>
   <div class="ends"><span>${date(start)}</span><span>${date(snapshot.now)}</span></div>
  </section>
  <section class="performance">
   <div class="entry"><h3>${labels[metric]}</h3>${options.length > 1 ? `<select id="metric" aria-label="Chọn chỉ số">${options.map((k) => `<option value="${k}" ${metric === k ? "selected" : ""}>${labels[k]}</option>`).join("")}</select>` : ""}</div>
   <div id="plot"></div>
   <div class="ends"><span>${raw ? "Từng lượt đo" : "Trung bình theo khoảng"} · GMT+7</span><span id="extent"></span></div>
  </section>`;
  if ($("#metric"))
    $("#metric").onchange = (e) => {
      metric = e.target.value;
      report(ctx);
    };
  const values = samples.map((p) => p[metric]).filter((v) => v != null);
  const plot = $("#plot");
  if (!values.length) {
    plot.textContent = "Chưa có mẫu đo thành công trong khoảng này.";
    return;
  }
  const max = Math.max(...values),
    min = Math.min(...values);
  $("#extent").textContent =
    "Thấp nhất " + min + unit + " · Cao nhất " + max + unit;
  const top =
    metric === "cpu" ? 100 : Math.max(10, Math.ceil((max * 1.15) / 10) * 10);
  const x = (i) =>
    (1000 * (samples[i].time - samples[0].time)) /
    Math.max(1, samples.at(-1).time - samples[0].time);
  const y = (v) => 200 - (v * 196) / top;
  let paths = [],
    line = [];
  function flush() {
    if (line.length) paths.push(line);
    line = [];
  }
  samples.forEach((p, i) => {
    if (
      p[metric] == null ||
      (raw && i && p.time - samples[i - 1].time > snapshot.interval * 1500)
    )
      flush();
    if (p[metric] != null) line.push([x(i), y(p[metric])]);
  });
  flush();
  plot.innerHTML = `<div class="canvas" tabindex="0" role="slider" aria-label="${labels[metric]} theo thời gian" aria-valuemin="1" aria-valuemax="${samples.length}" aria-valuenow="${samples.length}">
    ${[0, 1, 2, 3, 4].map((n) => `<div class="guide" style="top:${n * 25}%"><span>${Math.round((top * (4 - n)) / 4)}</span></div>`).join("")}
    <svg viewBox="0 0 1000 200" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="fade" x1="0" x2="0" y1="0" y2="1"><stop stop-color="currentColor" stop-opacity=".35"/><stop offset="100%" stop-color="currentColor" stop-opacity=".02"/></linearGradient></defs>
    ${paths.map((points) => `<polygon fill="url(#fade)" points="${points[0][0]},200 ${points.join(" ")} ${points.at(-1)[0]},200"/><polyline points="${points.join(" ")}" stroke="currentColor" vector-effect="non-scaling-stroke" stroke-width="2.4" stroke-linejoin="round" fill="none"/>`).join("")}</svg>
    ${paths
      .filter((p) => p.length === 1)
      .map(
        (p) =>
          `<i class="dot" style="left:${p[0][0] / 10}%;top:${p[0][1] / 2}%"></i>`,
      )
      .join("")}
    <div id="cursor" hidden><i class="dot"></i></div>
    <div id="bubble" hidden></div>
    <div id="axis"></div>
  </div>`;
  const canvas = $(".canvas"),
    bubble = $("#bubble"),
    cursor = $("#cursor");
  const ticks = Math.min(samples.length, canvas.clientWidth < 480 ? 3 : 5);
  $("#axis").innerHTML = Array.from({ length: ticks }, (_, n) => {
    const time =
      samples[0].time +
      ((samples.at(-1).time - samples[0].time) * n) / Math.max(1, ticks - 1);
    return (
      "<span>" +
      (range === "1h"
        ? format.format(time)
        : range === "24h"
          ? format.format(time).slice(0, 5)
          : date(time).split(" · ")[0]) +
      "</span>"
    );
  }).join("");
  let selected = samples.length - 1;
  function highlight(i) {
    selected = Math.max(0, Math.min(samples.length - 1, i));
    const p = samples[selected],
      v = p[metric];
    const left = x(selected) / 10;
    cursor.hidden = bubble.hidden = false;
    cursor.style.left = left + "%";
    cursor.firstChild.hidden = v == null;
    cursor.firstChild.style.top = (v != null ? y(v) / 2 : 0) + "%";
    const when =
      date(p.time) +
      (raw ? "" : " – " + date(Math.min(snapshot.now, p.time + width)));
    const val =
      v == null
        ? p.ok === 0
          ? "Không phản hồi"
          : "Chưa có dữ liệu"
        : v + unit;
    bubble.textContent =
      when +
      "\n" +
      labels[metric] +
      " · " +
      val +
      (raw
        ? ""
        : p.total
          ? "\n" + p.up + "/" + p.total + " lượt thành công"
          : "");
    canvas.setAttribute("aria-valuenow", selected + 1);
    canvas.setAttribute("aria-valuetext", bubble.textContent);
    bubble.style.left =
      Math.max(
        -20,
        Math.min(
          canvas.clientWidth - bubble.offsetWidth,
          (canvas.clientWidth * left) / 100 - bubble.offsetWidth / 2,
        ),
      ) + "px";
    bubble.style.top = v != null && y(v) < 95 ? "55%" : "3%";
  }
  canvas.onpointerdown = canvas.onpointermove = (e) => {
    const rect = canvas.getBoundingClientRect();
    const mouse = ((e.clientX - rect.left) / rect.width) * 1000;
    let index = 0;
    while (index + 1 < samples.length && mouse > (x(index) + x(index + 1)) / 2)
      index++;
    highlight(index);
  };
  canvas.onpointerleave = (e) => {
    if (e.pointerType === "mouse") cursor.hidden = bubble.hidden = true;
  };
  canvas.onfocus = () => highlight(selected);
  canvas.onblur = () => (cursor.hidden = bubble.hidden = true);
  canvas.onkeydown = (e) => {
    const n = {
      ArrowLeft: selected - 1,
      ArrowRight: selected + 1,
      Home: 0,
      End: samples.length - 1,
    }[e.key];
    if (n != null) {
      e.preventDefault();
      highlight(n);
    }
  };
  if (["metric", ""].includes(oldFocus) && oldFocus)
    $("#metric")?.focus({ preventScroll: true });
}

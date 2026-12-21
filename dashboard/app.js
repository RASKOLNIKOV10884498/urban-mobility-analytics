"use strict";
const $ = (id) => document.getElementById(id);
const fmt = (x, d = 0) =>
  x.toLocaleString("en-US", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });
const usd = (x, d = 0) => "$" + fmt(x, d);
const sum = (rows, k) => rows.reduce((s, r) => s + Number(r[k]), 0);
const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const weekdays = "Mon Tue Wed Thu Fri Sat Sun".split(" ");
const conditions = ["Dry", "Light precipitation", "Rain", "Snow"];
const { days, zones } = snapshot;
const repo = "https://github.com/RASKOLNIKOV10884498/urban-mobility-analytics";
months.forEach((x, i) => $("month").add(new Option(x, i + 1)));
conditions.forEach((x) => $("condition").add(new Option(x, x)));
const weekday = (r) => (new Date(r.trip_date).getUTCDay() + 6) % 7;
const month = (r) => Number(r.trip_date.slice(5, 7));
const tile = (name, value, desc) =>
  `<div class="kpi"><small>${name}</small><b>${value}</b><div class="sub">${desc}</div></div>`;
const metrics = (...args) => '<div class="metrics">' + args.join("") + "</div>";
const table = (head, rows) =>
  `<div class="table"><table><thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${rows.map((row) => "<tr>" + row.map((x) => `<td>${x}</td>`).join("") + "</tr>").join("")}</tbody></table></div>`;
const clock = (h) => String(h % 24).padStart(2, "0") + ":00";
const peak = (a) => a.indexOf(Math.max(...a));
function bars(labels, values) {
  const max = Math.max(...values);
  return (
    '<div class="bars">' +
    labels
      .map(
        (x, i) =>
          `<div class="line ${values[i] === max ? "best" : ""}"><span>${x}</span><div class="track"><i style="width:${(100 * values[i]) / max}%"></i></div><strong>${values[i] ? fmt(values[i]) : "—"}</strong></div>`,
      )
      .join("") +
    "</div>"
  );
}
function grouped(rows, labels, key) {
  return labels.map((label, i) => {
    const group = rows.filter((r) => key(r) === i);
    return group.length ? sum(group, "total_trips") / group.length : 0;
  });
}
function demand(rows) {
  const n = sum(rows, "total_trips"),
    avg = n / rows.length;
  const hours = Array.from({ length: 24 }, (_, i) =>
    rows.reduce((a, r) => a + r.hours[i], 0),
  );
  const p = peak(hours),
    weekly = grouped(rows, weekdays, weekday),
    monthly = grouped(rows, months, (r) => month(r) - 1);
  const busiest = rows.reduce((a, r) =>
    +r.total_trips > +a.total_trips ? r : a,
  );
  const detail = (h) =>
    `${clock(h)}–${clock(h + 1)} · ${fmt(hours[h])} trips · ${fmt((100 * hours[h]) / n, 1)}%`;
  $("results").innerHTML =
    metrics(
      tile("Total pickups", fmt(n), fmt(rows.length) + " days selected"),
      tile("Trips per day", fmt(avg), "Daily average"),
      tile("Peak hour", clock(p), fmt(hours[p]) + " pickups"),
      tile("Busiest day", fmt(+busiest.total_trips), busiest.trip_date),
    ) +
    `<div class="grid"><article><h2>Pickups by hour</h2><p>Combined across selected days. Select a bar for its count.</p>
 <div class="plot">${hours.map((v, i) => `<button class="${i === p ? "hot" : ""}" aria-label="${detail(i)}" title="${detail(i)}" style="height:${(100 * v) / hours[p]}%"></button>`).join("")}</div>
 <div class="axis"><span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>23:00</span></div><div id="detail" class="readout">${detail(p)}</div></article>
 <article><h2>Day of the week</h2><p>Average pickups per observed day</p>${bars(weekdays, weekly)}</article></div>
 <div class="grid"><article><h2>Monthly demand</h2><p>Daily averages account for different month lengths. A dash indicates no selected days.</p>${bars(months, monthly)}</article>
 <article><h2>When to plan for demand</h2><p>${weekdays[peak(weekly)]} had the highest daily average in this selection, with <b>${fmt(Math.max(...weekly))} pickups</b>. The busiest hour across the selection accounted for ${fmt((hours[p] * 100) / n, 1)}% of trips.</p><p>These counts measure recorded trips. Riders who could not find a taxi are missing from the data.</p><p><a href="#weather">Compare weather conditions →</a></p><p><a href="#areas">Explore annual pickup areas →</a></p></article></div>`;
  document.querySelectorAll(".plot button").forEach((b, i) => {
    b.onclick =
      b.onfocus =
      b.onmouseenter =
        () => {
          $("detail").textContent = detail(i);
        };
  });
}
function weather(rows) {
  const n = sum(rows, "charged"),
    gross = sum(rows, "gross");
  const stats = conditions.map((c) => {
    const subset = rows.filter((r) => r.weather_condition === c),
      k = subset.length;
    return k
      ? [
          c,
          k,
          fmt(sum(subset, "total_trips") / k),
          usd(sum(subset, "gross") / k),
          usd(sum(subset, "tips") / k),
          fmt(sum(subset, "avg_temperature_f") / k, 1) + " °F",
        ]
      : [c, 0, "—", "—", "—", "—"];
  });
  $("results").innerHTML =
    metrics(
      tile(
        "Trips",
        fmt(sum(rows, "total_trips")),
        rows.length + " days selected",
      ),
      tile("Gross charges", usd(gross), fmt(n) + " financial records"),
      tile("Charge per trip", usd(gross / n, 2), "Financial records only"),
      tile("Recorded tips", usd(sum(rows, "tips")), "Selected days"),
    ) +
    `<article><h2>Daily averages by weather</h2><p>Compare typical days within the selected period. Each day counts equally.</p>
 ${table(["Condition", "Days", "Trips", "Charges", "Tips", "Temperature"], stats)}</article>
 <div class="grid"><article><h2>What did weather explain in 2021?</h2><p>Temperature, precipitation, snow and wind together explained <b>9.6%</b> of daily trip variation across the full year. Snowfall had the strongest linear association with demand (r = −0.283).</p><p>Only 24 days had snow. Season, weekday and other factors may also explain the difference. <a href="${repo}/tree/main/analysis/outputs">Review the model results ↗</a></p></article>
 <article><h2>Why two trip counts?</h2><p>The financial analysis requires fares and total charges between $1 and $500. Demand includes all positive fares. Gross charges include taxes and fees and do not measure driver income.</p><p><a href="#notes">See definitions →</a></p></article></div>`;
}
function areas() {
  const total = sum(zones, "total_trips");
  $("results").innerHTML =
    metrics(
      tile("Annual trips", fmt(total), "All pickup groups"),
      tile("Named areas", "257", "Borough and zone pairs"),
      tile(
        "Top five share",
        fmt((100 * sum(zones.slice(0, 5), "total_trips")) / total, 2) + "%",
        "Of all trips",
      ),
      tile("Other labels", "2,097", "Unknown or outside NYC"),
    ) +
    `<article><h2>Pickup area rankings</h2><p>Full-year 2021 totals. Monthly and weather filters apply only to the other views.</p>
 <div class="row"><label>Borough<select id="borough"><option value="">All boroughs</option></select></label><label>Find a zone<input id="search" type="search" placeholder="e.g. Corona"></label><button id="zoneDownload" class="primary">Export zones ↓</button></div>
 <div id="zoneRows"></div><div class="row"><button id="prev">← Previous</button><span id="page"></span><button id="next">Next →</button></div></article>`;
  [...new Set(zones.map((z) => z.borough))]
    .sort()
    .forEach((b) =>
      $("borough").add(new Option(b === "N/A" ? "Outside NYC" : b, b)),
    );
  let page = 0,
    filtered;
  function draw() {
    filtered = zones.filter(
      (z) =>
        (!$("borough").value || z.borough === $("borough").value) &&
        z.pickup_zone
          .toLowerCase()
          .includes($("search").value.trim().toLowerCase()),
    );
    const start = page * 12;
    $("zoneRows").innerHTML = filtered.length
      ? `<p>${filtered.length} groups · ${fmt(sum(filtered, "total_trips"))} trips</p>` +
        table(
          ["Pickup area", "Borough", "Trips", "City share", "Avg. miles"],
          filtered
            .slice(start, start + 12)
            .map((z) => [
              z.pickup_zone === "N/A" ? "Unknown" : z.pickup_zone,
              z.borough,
              fmt(+z.total_trips),
              fmt((+z.total_trips * 100) / total, 3) + "%",
              fmt(+z.avg_trip_distance_miles, 2),
            ]),
        )
      : "No matching areas. Try another name or borough.";
    $("page").textContent = filtered.length
      ? `${start + 1}–${Math.min(start + 12, filtered.length)} of ${filtered.length}`
      : "";
    $("prev").disabled = !page;
    $("next").disabled = start + 12 >= filtered.length;
    $("zoneDownload").disabled = !filtered.length;
  }
  $("search").oninput = $("borough").onchange = () => {
    page = 0;
    draw();
  };
  $("prev").onclick = () => {
    page--;
    draw();
  };
  $("next").onclick = () => {
    page++;
    draw();
  };
  $("zoneDownload").onclick = () => download(filtered, "zones");
  draw();
}
function download(rows, name) {
  const keys = Object.keys(rows[0]).filter((k) => k !== "hours");
  const csv = [
    keys.join(","),
    ...rows.map((r) =>
      keys.map((k) => '"' + String(r[k]).replaceAll('"', '""') + '"').join(","),
    ),
  ].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = "urban-mobility-2021-" + name + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
function render() {
  const view = ["#weather", "#areas", "#notes"].includes(location.hash)
    ? location.hash
    : "#demand";
  document.querySelectorAll("nav a").forEach((a) => {
    if (a.hash === view) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  $("filters").hidden = ["#areas", "#notes"].includes(view);
  $("conditionLabel").hidden = view !== "#demand";
  if (view === "#areas") return areas();
  if (view === "#notes") {
    $("results").innerHTML =
      `<article><h2>How to read this dashboard</h2><p>This 2021 snapshot combines NYC Taxi and Limousine Commission green taxi records with daily weather observations. Filters run in your browser. No sign-in or live warehouse connection is required.</p>
 <h2>Trip definitions</h2><p>Demand covers 1,016,954 trips with positive fares and distances from 0.1 to 100 miles. Hours use the pickup timestamps as stored in the source. The separate financial sample covers 1,016,903 trips subject to the same distance rule and a $1–$500 range for both fare and total charge.</p>
 <h2>Weather</h2><p>Days with snowfall are classified as snow. Otherwise, precipitation of at least 0.1 inch counts as rain, a smaller positive amount as light precipitation and zero as dry. Comparisons describe observed differences and cannot establish cause.</p>
 <h2>Location checks</h2><p>The TLC lookup maps each pickup ID once. Both Corona IDs are combined. Unknown (440) and outside-NYC (1,657) pickups remain in the total. Annual area counts reconcile to hourly and daily demand.</p>
 <p><a href="${repo}">Source code and methodology ↗</a> · <a href="${repo}/tree/main/data">Download source aggregates ↗</a></p></article>`;
    return;
  }
  const rows = days.filter(
    (r) =>
      (!$("month").value || month(r) === +$("month").value) &&
      (!$("day").value ||
        $("day").value === (weekday(r) < 5 ? "Weekdays" : "Weekends")) &&
      (view === "#weather" ||
        !$("condition").value ||
        $("condition").value === r.weather_condition),
  );
  $("download").disabled = !rows.length;
  $("download").onclick = () => download(rows, "daily");
  if (!rows.length) {
    $("results").innerHTML =
      "<article><h2>No days match these filters</h2><p>Reset the filters or choose a different month or weather condition.</p></article>";
    return;
  }
  if (view === "#weather") weather(rows);
  else demand(rows);
}
$("reset").onclick = () => {
  document
    .querySelectorAll("#filters select")
    .forEach((s) => (s.selectedIndex = 0));
  render();
};
$("filters").onchange = render;
window.onhashchange = () => {
  render();
  window.scrollTo(0, 0);
};
render();

/* Monday report: last week's quote requests, emailed to the shop.
 *
 * Netlify runs this on the schedule set in netlify.toml (Mondays 7:00 am Phoenix time).
 * It reads the quote form's submissions from Netlify and sends one email through Resend.
 * It stays switched off until these environment variables are set in Netlify:
 *   ARTCRAFT_NETLIFY_TOKEN  a Netlify personal access token, used only to read the form submissions
 *   ARTCRAFT_MAIL_KEY       the Resend key the quote email already uses
 *   REPORT_EMAIL_TO         who gets the report, comma-separated (falls back to QUOTE_EMAIL_TO)
 * Optional:
 *   REPORT_IGNORE           the shop's own test addresses or names, comma-separated. A request whose email, organisation
 *                           or name contains one of these is left out and counted as a test. The report's own recipients
 *                           and anything with the word "test" in the name are always treated this way.
 *   REPORT_DASHBOARD_URL    link to the traffic dashboard, shown as a button
 *   QUOTE_EMAIL_FROM        sender, shared with the quote email
 */

const NAVY = "#052554", RED = "#BB1916", INK = "#0E1A33", MUTED = "#4A5468", LINE = "#D3D8E2", PAPER = "#F1F3F7", GREEN = "#1B6B3A";
const FONT = "font-family:Arial,Helvetica,sans-serif;";
const DAY = 86400000, TZ = "America/Phoenix";

function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function money(n) {
  return "$" + Number(n).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}
function day(t, opts) {
  return new Date(t).toLocaleDateString("en-US", Object.assign({ timeZone: TZ, month: "short", day: "numeric" }, opts || {}));
}

/* The order sheet link inside each submission's summary carries the structured order. */
function orderOf(summary) {
  const m = /\/order\.html#([A-Za-z0-9_-]+)/.exec(summary || "");
  if (!m) return null;
  try {
    const d = JSON.parse(Buffer.from(m[1].replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"));
    return d && d.v === 1 ? d : null;
  } catch (e) {
    return null;
  }
}

/* One row per quote request. Tests (the shop's own addresses, or the word "test" in the name) are marked so they can be left out. */
function toQuotes(submissions, ignore) {
  const skip = (ignore || []).map((x) => String(x).trim().toLowerCase()).filter(Boolean);
  return submissions
    .map((s) => {
      const data = s.data || {}, d = orderOf(data.summary);
      return {
        at: Date.parse(s.created_at),
        org: data.org || data.name || "(no name)",
        name: data.org ? data.name || "" : "",
        item: d ? `${d.qty} × ${d.label}` : data.garment || "Quote request",
        pieces: d ? Number(d.qty) || 0 : Number(data.qty) || 0,
        total: d && d.total ? Number(d.total) : 0,
        need: d && d.need ? d.need : "",
        test: /\btest\b/i.test((data.org || "") + " " + (data.name || "")) ||
          skip.some((x) => [data.email, data.org, data.name].some((v) => String(v || "").toLowerCase().includes(x))),
      };
    })
    .filter((q) => !isNaN(q.at))
    .sort((a, b) => b.at - a.at);
}

function stats(list) {
  const priced = list.filter((q) => q.total > 0);
  return {
    count: list.length,
    value: priced.reduce((t, q) => t + q.total, 0),
    pieces: list.reduce((t, q) => t + q.pieces, 0),
    unpriced: list.length - priced.length,
  };
}

function buildReport(submissions, now, dashboardUrl, ignore) {
  const all = toQuotes(submissions, ignore), quotes = all.filter((q) => !q.test);
  const week = quotes.filter((q) => q.at > now - 7 * DAY && q.at <= now);
  const prior = quotes.filter((q) => q.at > now - 14 * DAY && q.at <= now - 7 * DAY);
  const tests = all.filter((q) => q.test && q.at > now - 7 * DAY && q.at <= now).length;
  const w = stats(week), p = stats(prior);
  const range = `${day(now - 7 * DAY)} to ${day(now - DAY)}`;

  const change = (a, b, fmt) => {
    if (!b && !a) return `<span style="color:${MUTED}">same as the week before</span>`;
    if (!b) return `<span style="color:${GREEN}">up from ${fmt(0)} the week before</span>`;
    if (a === b) return `<span style="color:${MUTED}">same as the week before</span>`;
    return `<span style="color:${a > b ? GREEN : RED}">${a > b ? "up" : "down"} from ${fmt(b)} the week before</span>`;
  };
  const tile = (label, value, sub) => `<td valign="top" width="33%" style="padding:14px 12px;border:1px solid ${LINE};background:#ffffff">
    <div style="${FONT}font-size:11px;letter-spacing:1px;text-transform:uppercase;color:${MUTED}">${label}</div>
    <div style="${FONT}font-size:28px;line-height:1.15;font-weight:bold;color:${INK};padding:4px 0">${value}</div>
    <div style="${FONT}font-size:12.5px;line-height:1.4">${sub}</div></td>`;
  const th = (t, right) => `<th align="${right ? "right" : "left"}" style="${FONT}font-size:11px;letter-spacing:1px;text-transform:uppercase;color:#ffffff;background:${NAVY};padding:9px 12px;white-space:nowrap">${t}</th>`;
  const td = (t, right) => `<td align="${right ? "right" : "left"}" valign="top" style="${FONT}font-size:14px;line-height:1.45;color:${INK};padding:10px 12px;border-bottom:1px solid ${LINE}">${t}</td>`;

  let rows = `<tr><td style="background:${NAVY};border-bottom:5px solid ${RED};padding:20px 24px">
    <div style="${FONT}font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#C9D3E6">Artcraft Sports Apparel · weekly report</div>
    <div style="${FONT}font-size:26px;line-height:1.15;font-weight:bold;text-transform:uppercase;color:#ffffff;padding-top:6px">${w.count} quote request${w.count === 1 ? "" : "s"} last week</div>
    <div style="${FONT}font-size:14px;color:#ffffff;padding-top:8px">${esc(range)}</div>
  </td></tr>`;

  rows += `<tr><td style="padding:20px 24px 4px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr>
    ${tile("Quote requests", w.count, change(w.count, p.count, (n) => n))}
    ${tile("Estimated value", money(w.value), change(w.value, p.value, money))}
    ${tile("Pieces asked for", w.pieces.toLocaleString("en-US"), change(w.pieces, p.pieces, (n) => n.toLocaleString("en-US")))}
  </tr></table></td></tr>`;
  if (w.count) rows += `<tr><td style="padding:8px 24px 0;${FONT}font-size:13.5px;line-height:1.5;color:${MUTED}">Average ${money(w.value / Math.max(1, w.count - w.unpriced))} per priced request.${w.unpriced ? ` ${w.unpriced} request${w.unpriced === 1 ? " was" : "s were"} priced by the shop and ${w.unpriced === 1 ? "is" : "are"} not in the dollar total.` : ""} Values are the website's estimates, before tax, not final quotes.</td></tr>`;

  rows += `<tr><td style="padding:22px 24px 8px;${FONT}font-size:16px;font-weight:bold;text-transform:uppercase;letter-spacing:.5px;color:${INK}">Last week's requests</td></tr>`;
  if (week.length) {
    rows += `<tr><td style="padding:0 24px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ${LINE};border-collapse:collapse"><tr>${th("Day")}${th("Customer")}${th("Order")}${th("Need by")}${th("Estimate", true)}</tr>
      ${week.map((q) => "<tr>" + td(`<span style="white-space:nowrap">${esc(day(q.at, { weekday: "short" }))}</span>`) +
        td(`<b>${esc(q.org)}</b>${q.name ? `<br><span style="color:${MUTED};font-size:12.5px">${esc(q.name)}</span>` : ""}`) +
        td(esc(q.item)) + td(q.need ? esc(day(q.need + "T12:00:00Z", { timeZone: "UTC" })) : `<span style="color:${MUTED}">Not given</span>`) +
        td(q.total ? `<b>${money(q.total)}</b>` : `<span style="color:${MUTED}">Shop to price</span>`, true) + "</tr>").join("")}
    </table></td></tr>`;
  } else {
    rows += `<tr><td style="padding:0 24px;${FONT}font-size:14.5px;line-height:1.55;color:${MUTED}">No quote requests came in through the website last week.</td></tr>`;
  }

  if (dashboardUrl) rows += `<tr><td style="padding:22px 24px 0"><a href="${esc(dashboardUrl)}" style="${FONT}display:inline-block;font-size:13px;font-weight:bold;text-transform:uppercase;letter-spacing:.5px;text-decoration:none;padding:10px 16px;border-radius:4px;background:${RED};color:#ffffff">Open the traffic dashboard</a></td></tr>`;
  rows += `<tr><td style="padding:24px;${FONT}font-size:12px;line-height:1.5;color:${MUTED}">Sent every Monday morning from the Artcraft website. Counts requests made through the quote form; calls and walk-ins are not included.${tests ? ` <b style="color:${INK}">${tests} test request${tests === 1 ? "" : "s"} from the shop's own addresses ${tests === 1 ? "was" : "were"} left out.</b>` : ""}</td></tr>`;

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0;padding:0;background:${PAPER}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${PAPER}"><tr><td align="center" style="padding:20px 10px">
<table role="presentation" width="640" cellpadding="0" cellspacing="0" style="width:640px;max-width:100%;background:#ffffff;border:1px solid ${LINE}">${rows}</table>
</td></tr></table></body></html>`;

  const text = [`Artcraft weekly report, ${range}`, `${w.count} quote requests, ${money(w.value)} estimated, ${w.pieces} pieces (week before: ${p.count}, ${money(p.value)})`, ""]
    .concat(week.map((q) => `${day(q.at, { weekday: "short" })}  ${q.org}  ${q.item}  ${q.total ? money(q.total) : "shop to price"}`)).join("\n");
  return { subject: `Artcraft weekly: ${w.count} quote request${w.count === 1 ? "" : "s"}, ${money(w.value)} estimated (${range})`, html, text, week: w, prior: p, tests };
}

exports.buildReport = buildReport;

async function netlify(path, token) {
  const res = await fetch("https://api.netlify.com/api/v1" + path, { headers: { Authorization: "Bearer " + token } });
  if (!res.ok) throw new Error("Netlify API " + res.status + " on " + path.split("?")[0]);
  return res.json();
}

exports.handler = async () => {
  const token = process.env.ARTCRAFT_NETLIFY_TOKEN, key = process.env.ARTCRAFT_MAIL_KEY || process.env.RESEND_API_KEY, siteId = process.env.SITE_ID;
  const to = (process.env.REPORT_EMAIL_TO || process.env.QUOTE_EMAIL_TO || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!token || !key || !to.length || !siteId) {
    console.log("Weekly report is not set up (ARTCRAFT_NETLIFY_TOKEN, ARTCRAFT_MAIL_KEY, REPORT_EMAIL_TO)");
    return { statusCode: 200, body: "Not set up" };
  }
  try {
    const forms = await netlify(`/sites/${siteId}/forms`, token);
    const form = forms.find((f) => f.name === "quote");
    if (!form) throw new Error("No form named quote on this site");
    const now = Date.now();
    let subs = [];
    for (let page = 1; page <= 10; page++) {
      const batch = await netlify(`/forms/${form.id}/submissions?per_page=100&page=${page}`, token);
      subs = subs.concat(batch);
      if (batch.length < 100 || batch.some((s) => Date.parse(s.created_at) < now - 14 * DAY)) break;
    }
    const ignore = [process.env.REPORT_IGNORE, process.env.REPORT_EMAIL_TO, process.env.QUOTE_EMAIL_TO].join(",").split(",");
    const mail = buildReport(subs, now, process.env.REPORT_DASHBOARD_URL || "", ignore);
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.QUOTE_EMAIL_FROM || "Artcraft Quotes <onboarding@resend.dev>", to, subject: mail.subject, html: mail.html, text: mail.text }),
    });
    if (!res.ok) throw new Error("Resend " + res.status + ": " + (await res.text()));
    console.log("Weekly report sent:", mail.subject, "| tests left out:", mail.tests);
    return { statusCode: 200, body: "Sent" };
  } catch (e) {
    console.error("Weekly report failed:", e.message);
    return { statusCode: 500, body: "Failed" };
  }
};

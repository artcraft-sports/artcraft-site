/* Sends the shop a designed HTML email for each quote request.
 *
 * Netlify runs this automatically after every verified form submission (the file name is the trigger).
 * It stays switched off until these environment variables are set in Netlify (Site configuration > Environment variables):
 *   ARTCRAFT_MAIL_KEY  API key from resend.com (RESEND_API_KEY also works)
 *   QUOTE_EMAIL_TO     who receives quote requests, comma-separated for more than one
 *   QUOTE_EMAIL_FROM   optional sender, e.g. "Artcraft Quotes <quotes@artcraftsports.com>" (the domain must be verified in Resend).
 *                      Until a domain is verified, leave it unset: Resend's test sender only delivers to the Resend account owner's address.
 * Netlify's own plain-text notification keeps working either way; turn it off in Netlify once this one is confirmed.
 */

const NAVY = "#052554", RED = "#BB1916", INK = "#0E1A33", MUTED = "#4A5468", LINE = "#D3D8E2", PAPER = "#F1F3F7";
const FONT = "font-family:Arial,Helvetica,sans-serif;";

function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function money(n) {
  return "$" + Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function hex(h) {
  return /^#[0-9a-f]{6}$/i.test(h || "") ? h : "#F4F5F7";
}
function fmtDate(iso) {
  return iso ? new Date(iso + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "short", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }) : "";
}
function fileUrl(v) {
  if (!v) return "";
  if (typeof v === "string") return /^https:\/\//.test(v) ? v : "";
  return typeof v.url === "string" && /^https:\/\//.test(v.url) ? v.url : "";
}

/* The order sheet link inside the summary carries the structured order (no customer details). */
function sheetFromSummary(summary) {
  const m = /(https?:\/\/[^\s#]+\/order\.html)#([A-Za-z0-9_-]+)/.exec(summary || "");
  if (!m) return { link: "", d: null };
  try {
    const d = JSON.parse(Buffer.from(m[2].replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"));
    return { link: m[0], d: d && d.v === 1 ? d : null };
  } catch (e) {
    return { link: m[0], d: null };
  }
}

const th = (t, right) => `<th align="${right ? "right" : "left"}" style="${FONT}font-size:11px;letter-spacing:1px;text-transform:uppercase;color:#ffffff;background:${NAVY};padding:9px 12px;white-space:nowrap">${t}</th>`;
const td = (t, right, extra) => `<td align="${right ? "right" : "left"}" valign="top" style="${FONT}font-size:14px;line-height:1.45;color:${INK};padding:10px 12px;border-bottom:1px solid ${LINE};${extra || ""}">${t}</td>`;
const h2 = (t) => `<tr><td style="padding:22px 24px 8px"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="width:20px;border-top:4px solid ${RED};font-size:0;line-height:0">&nbsp;</td><td style="${FONT}font-size:16px;font-weight:bold;text-transform:uppercase;letter-spacing:.5px;color:${INK};padding-left:9px">${t}</td></tr></table></td></tr>`;
const table = (head, rows) => `<tr><td style="padding:0 24px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ${LINE};border-collapse:collapse"><tr>${head}</tr>${rows}</table></td></tr>`;
const note = (t, flag) => `<tr><td style="padding:8px 24px 0;${FONT}font-size:13.5px;line-height:1.5;color:${flag ? RED : MUTED};${flag ? "font-weight:bold;" : ""}">${t}</td></tr>`;
const button = (href, label, solid) => `<a href="${esc(href)}" style="${FONT}display:inline-block;font-size:13px;font-weight:bold;text-transform:uppercase;letter-spacing:.5px;text-decoration:none;padding:10px 16px;border-radius:4px;margin:0 8px 8px 0;${solid ? `background:${RED};color:#ffffff;border:2px solid ${RED}` : `background:#ffffff;color:${NAVY};border:2px solid ${NAVY}`}">${esc(label)}</a>`;

function buildEmail(data) {
  const { link, d } = sheetFromSummary(data.summary);
  const org = data.org || "", name = data.name || "", email = data.email || "", phone = data.phone || "";
  const title = d ? `${d.qty} × ${d.label}` : (data.garment || "Quote request");
  let days = null;
  if (d && d.need) days = Math.round((Date.parse(d.need + "T00:00:00Z") - Date.parse(d.made + "T00:00:00Z")) / 86400000);

  let rows = "";
  rows += `<tr><td style="background:${NAVY};border-bottom:5px solid ${RED};padding:20px 24px">
    <div style="${FONT}font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#C9D3E6">Artcraft Sports Apparel · new quote request</div>
    <div style="${FONT}font-size:26px;line-height:1.15;font-weight:bold;text-transform:uppercase;color:#ffffff;padding-top:6px">${esc(title)}</div>
    <div style="${FONT}font-size:14px;color:#ffffff;padding-top:8px">${d && d.need ? `<b>Need by ${esc(fmtDate(d.need))}</b>${days !== null && days >= 0 ? ` · ${days} days out` : ""}` : (data.date ? `<b>Need by ${esc(data.date)}</b>` : "No deadline given")}</div>
  </td></tr>`;

  /* who */
  rows += `<tr><td style="padding:18px 24px 4px">
    <div style="${FONT}font-size:19px;font-weight:bold;color:${INK}">${esc(org || name)}</div>
    <div style="${FONT}font-size:14.5px;line-height:1.5;color:${MUTED};padding:2px 0 12px">${esc([org ? name : "", email, phone].filter(Boolean).join(" · "))}</div>
    ${email ? button("mailto:" + email + "?subject=" + encodeURIComponent("Your Artcraft quote"), "Reply to customer", true) : ""}${phone ? button("tel:" + phone.replace(/[^\d+]/g, ""), "Call " + phone) : ""}${link ? button(link, "Open order sheet") : ""}
  </td></tr>`;

  if (d) {
    /* garments */
    rows += h2("Garments to order");
    if (d.custom) rows += note(`${esc(d.qty)} × ${esc(d.label)}. Priced by the shop; see the customer's notes.`, true);
    else if (d.own) rows += note(`Customer supplies the ${esc(d.qty)} garments. Nothing to order.`, true);
    else {
      rows += table(th("Style") + th("Color") + th("Sizes") + th("Pcs", true) + th("SanMar"),
        d.groups.map((o) => "<tr>" +
          td(`<b style="font-size:16px">${esc(o.style)}</b><br><span style="color:${MUTED};font-size:12.5px">${esc(o.name)}</span>`) +
          td(`${o.hex ? `<span style="display:inline-block;width:12px;height:12px;border-radius:6px;border:1px solid #8A93A6;background:${hex(o.hex)}"></span>&nbsp;` : ""}${esc(o.color)}${o.colorOk === false ? `<br><span style="color:${RED};font-size:12.5px;font-weight:bold">Not listed in this style. Confirm.</span>` : ""}`) +
          td(o.sizes ? esc(o.sizes) : `<span style="color:${RED};font-weight:bold">Not given yet</span>`) +
          td(esc(o.pcs), true) +
          td(`<a href="https://www.sanmar.com/search?text=${encodeURIComponent(o.style)}" style="color:${NAVY};font-weight:bold">Catalog</a><br><a href="https://docs.companycasuals.com/productspecifications/SpecSheetMeasurements_${encodeURIComponent(o.style)}.pdf" style="color:${NAVY};font-weight:bold">Sizes&nbsp;and&nbsp;colors</a>`) +
          "</tr>").join("") +
        `<tr>${td("<b>Total pieces</b>", false, `background:${PAPER};border-bottom:0`)}${td("", false, `background:${PAPER};border-bottom:0`)}${td("", false, `background:${PAPER};border-bottom:0`)}${td(`<b>${esc(d.qty)}</b>`, true, `background:${PAPER};border-bottom:0`)}${td("", false, `background:${PAPER};border-bottom:0`)}</tr>`);
    }

    /* the shirt drawing the customer saw */
    const mocks = [["Front", fileUrl(data.mock)], ["Back", fileUrl(data.mock2)]].filter((m) => m[1]);
    if (mocks.length) {
      rows += h2("What the customer saw");
      rows += `<tr><td style="padding:0 24px"><table role="presentation" cellpadding="0" cellspacing="0"><tr>${mocks.map((m) =>
        `<td valign="top" style="padding:0 12px 0 0"><a href="${esc(m[1])}"><img src="${esc(m[1])}" alt="${m[0]} of the shirt" width="260" height="260" style="display:block;width:260px;max-width:100%;height:auto;border:1px solid ${LINE}"></a><div style="${FONT}font-size:11px;letter-spacing:1px;text-transform:uppercase;color:${MUTED};padding-top:5px">${m[0]}</div></td>`).join("")}</tr></table></td></tr>`;
      rows += note("Rough preview from the website, not a proof. Colors and placement are approximate.");
    }

    /* decoration */
    rows += h2("Decoration");
    const art = { Front: fileUrl(data.art), Back: fileUrl(data.art2), Sleeve: fileUrl(data.art3) };
    if (d.spots && d.spots.length) {
      rows += table(th("Spot") + th("Inks", true) + th("Artwork") + th("Colors seen in the art"),
        d.spots.map((s) => {
          const u = art[s.spot], isImg = /\.(png|jpe?g|gif|webp)$/i.test(s.file || "");
          const artCell = s.file
            ? (u && isImg ? `<a href="${esc(u)}"><img src="${esc(u)}" alt="${esc(s.spot)} artwork" width="110" style="display:block;width:110px;max-width:110px;height:auto;border:1px solid ${LINE};background:${hex(d.hex)};margin-bottom:5px"></a>` : "") +
              (u ? `<a href="${esc(u)}" style="color:${NAVY};font-weight:bold">${esc(s.file)}</a>` : esc(s.file))
            : `<span style="color:${RED};font-weight:bold">No art attached</span>`;
          return "<tr>" + td(`<b>${esc(s.spot)}</b>${s.spot === "Front" && d.place ? `<br><span style="color:${MUTED};font-size:12.5px">${esc(d.place)}</span>` : ""}`) +
            td(s.inks ? esc(s.inks) : "", true) + td(artCell) +
            td(s.seen ? `${esc(s.seen)}<br><span style="color:${MUTED};font-size:12.5px">auto-detected, confirm on the proof</span>` : "") + "</tr>";
        }).join(""));
    }
    rows += note(`<b style="color:${INK}">${esc(d.method || "See notes")}</b>${d.deco && d.deco !== d.method ? ": " + esc(d.deco) : ""}${d.special ? ". Special ink requested (metallic, puff or similar)." : ""}`);

    /* estimate */
    rows += h2("Estimate the customer saw");
    if (d.total) {
      let r = d.lines.map((l) => "<tr>" + td(esc(l[0])) + td(l[1] === null ? "On your quote" : money(l[1]) + " each", true) + "</tr>").join("");
      r += "<tr>" + td(`<b>${d.tbd ? "Decoration, each" : "Each"} × ${esc(d.qty)}</b>`) + td(`<b>${money(d.each * d.qty)}</b>`, true) + "</tr>";
      if (d.big) r += "<tr>" + td(`Bigger sizes (${esc(d.big[0])})`) + td(money(d.big[1]), true) + "</tr>";
      if (d.kid) r += "<tr>" + td(`Toddler and youth sizes (${esc(d.kid[0])} pieces)`) + td(money(d.kid[1]), true) + "</tr>";
      r += (d.setup || []).map((l) => "<tr>" + td(esc(l[0]) + ", one time") + td(money(l[1]), true) + "</tr>").join("");
      const tot = `${FONT}font-size:18px;font-weight:bold;text-transform:uppercase;color:#ffffff;background:${NAVY};padding:13px 12px`;
      r += `<tr><td style="${tot}">${d.tbd ? "Decoration estimate" : "Estimated total"}</td><td align="right" style="${tot}">${money(d.total)}</td></tr>`;
      rows += table(th("Item") + th("Amount", true), r);
      rows += note(`About ${money(d.total / d.qty)} per piece, setup included. Tax not included.`);
      if (d.tbd) rows += note("Garment price was not included in what the customer saw. Add it on the quote.", true);
    } else rows += note(`No price was shown to the customer: ${esc(d.note)}`, true);
  } else {
    /* no structured order (older page version): fall back to the plain summary */
    rows += h2("Request");
    rows += `<tr><td style="padding:0 24px"><pre style="font-family:Consolas,Menlo,monospace;font-size:13px;line-height:1.5;color:${INK};white-space:pre-wrap;margin:0">${esc(data.summary || data.estimate || "")}</pre></td></tr>`;
  }

  if (data.notes) {
    rows += h2("Customer notes");
    rows += `<tr><td style="padding:0 24px;${FONT}font-size:14.5px;line-height:1.55;color:${INK}">${esc(data.notes).replace(/\n/g, "<br>")}</td></tr>`;
  }
  rows += `<tr><td style="padding:24px;${FONT}font-size:12px;line-height:1.5;color:${MUTED}">Sent from the quote form on the Artcraft website. Replying to this email goes to the customer.</td></tr>`;

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0;padding:0;background:${PAPER}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${PAPER}"><tr><td align="center" style="padding:20px 10px">
<table role="presentation" width="640" cellpadding="0" cellspacing="0" style="width:640px;max-width:100%;background:#ffffff;border:1px solid ${LINE}">${rows}</table>
</td></tr></table></body></html>`;

  const subject = data.subject || `Quote: ${org || name} | ${title}`;
  return { subject, html, text: data.summary || data.estimate || "" };
}

exports.buildEmail = buildEmail;

exports.handler = async (event) => {
  let payload;
  try {
    payload = JSON.parse(event.body || "{}").payload || {};
  } catch (e) {
    return { statusCode: 400, body: "Bad payload" };
  }
  if (payload.form_name !== "quote") return { statusCode: 200, body: "Not the quote form" };

  const key = process.env.ARTCRAFT_MAIL_KEY || process.env.RESEND_API_KEY, to = (process.env.QUOTE_EMAIL_TO || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!key || !to.length) return { statusCode: 200, body: "Designed email is not set up (ARTCRAFT_MAIL_KEY and QUOTE_EMAIL_TO)" };

  const data = payload.data || {};
  const mail = buildEmail(data);
  const body = {
    from: process.env.QUOTE_EMAIL_FROM || "Artcraft Quotes <onboarding@resend.dev>",
    to,
    subject: mail.subject,
    html: mail.html,
    text: mail.text,
  };
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email || "")) body.reply_to = data.email;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    console.error("Resend rejected the email:", res.status, await res.text());
    return { statusCode: 502, body: "Email service error" };
  }
  return { statusCode: 200, body: "Sent" };
};

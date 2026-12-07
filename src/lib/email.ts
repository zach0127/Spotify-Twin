import "server-only";
import { Resend } from "resend";
import type { Person } from "./db";
import { withPhotos, type Artist } from "./artists";
import { siteUrl } from "./site";

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function shell(opts: { overline: string; emoji: string; title: string; subtitle: string; body: string; footer: string }) {
  return `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"></head>
<body style="margin:0;padding:0;background:#262626;font-family:${FONT};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#262626;padding:32px 12px;"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#1b1b1b;border-radius:16px;"><tr><td style="padding:40px 32px;">
  <div style="font-size:11px;letter-spacing:1px;text-transform:uppercase;color:#9a9a9a;"><span style="color:#9fa0f4;">&#9679;</span>&nbsp; ${opts.overline}</div>
  <div style="margin-top:14px;font-size:36px;line-height:1;">${opts.emoji}</div>
  <div style="margin-top:10px;font-size:32px;line-height:1.08;font-weight:700;letter-spacing:-1px;color:#ffffff;">${opts.title}<br><span style="color:#5e5e5e;">${opts.subtitle}</span></div>
  ${opts.body}
</td></tr></table>
<div style="max-width:520px;margin-top:20px;font-size:13px;color:#9a9a9a;text-align:center;">${opts.footer}</div>
</td></tr></table></body></html>`;
}

function button(href: string, label: string) {
  // "Bulletproof" button: the color sits on a table cell (bgcolor + style), because some mail apps
  // drop backgrounds on links, which left black text on the dark card.
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:24px;border-collapse:separate;"><tr>
  <td align="center" bgcolor="#ffffff" style="background-color:#ffffff;border-radius:999px;">
    <a href="${href}" target="_blank" style="display:block;padding:15px 20px;font-family:${FONT};font-size:16px;font-weight:600;line-height:20px;color:#000000;text-decoration:none;border-radius:999px;"><span style="color:#000000;">${label} &rarr;</span></a>
  </td></tr></table>`;
}

function artistsCard(artists: Artist[], genre: string | null) {
  const cells = artists
    .map(
      (a) => `<td align="center" valign="top" style="padding:0 12px 0 0;width:76px;">
        ${a.photo
          ? `<img src="${a.photo}" width="64" height="64" alt="" style="display:block;width:64px;height:64px;border-radius:50%;object-fit:cover;">`
          : `<div style="width:64px;height:64px;border-radius:50%;background:#303030;color:#9a9a9a;font-size:22px;line-height:64px;text-align:center;">${esc(a.name.charAt(0))}</div>`}
        <div style="margin-top:8px;font-size:13px;color:#ffffff;">${esc(a.name)}</div></td>`,
    )
    .join("");
  return `<div style="margin-top:24px;background:#262626;border-radius:16px;padding:16px;">
    ${artists.length ? `<div style="font-size:14px;color:#9a9a9a;margin-bottom:12px;">Artists you both love</div><table role="presentation" cellpadding="0" cellspacing="0"><tr>${cells}</tr></table>` : ""}
    ${genre ? `<div style="margin-top:${artists.length ? 16 : 0}px;padding-top:${artists.length ? 14 : 0}px;border-top:${artists.length ? "1px solid #303030" : "0"};font-size:14px;color:#9a9a9a;">Shared genre &nbsp; <span style="display:inline-block;background:#2b2a4d;color:#9fa0f4;border-radius:999px;padding:5px 12px;">${esc(genre)}</span></div>` : ""}
  </div>`;
}

const SENDER_NAME = "Find Your Audio Twin 2026";

/** EMAIL_FROM can be a bare address (the name above is added) or a full "Name <address>". */
function fromHeader() {
  const from = process.env.EMAIL_FROM?.trim() || "onboarding@resend.dev";
  return from.includes("<") ? from : `${SENDER_NAME} <${from}>`;
}

async function send(to: Person, subject: string, html: string) {
  if (to.unsubscribed) return;
  const unsub = `${siteUrl()}/u/${to.token}`;
  if (!process.env.RESEND_API_KEY) {
    console.log(`\n[email skipped: RESEND_API_KEY not set]\nTo: ${to.email}\nSubject: ${subject}\nStatus link: ${siteUrl()}/s/${to.token}\n`);
    return;
  }
  const resend = new Resend(process.env.RESEND_API_KEY);
  const { error } = await resend.emails.send({
    from: fromHeader(),
    to: to.email,
    subject,
    html,
    headers: { "List-Unsubscribe": `<${unsub}>` },
  });
  if (error) console.error("Resend error:", error);
}

export async function sendStatusLink(p: Person) {
  const link = `${siteUrl()}/s/${p.token}`;
  const html = shell({
    overline: "You're in",
    emoji: "&#129776;",
    title: "Thanks, You're In.",
    subtitle: "Here's Your Status Link.",
    body: `<p style="margin:20px 0 0;font-size:15px;line-height:1.5;color:#9a9a9a;">We'll email you once we find a match. Save this email: open the link anytime to check your status.</p>
      ${button(link, "Check My Status")}
      <p style="margin:18px 0 0;font-size:14px;color:#9a9a9a;text-align:center;">This link is just for you, so please don't share it.</p>`,
    footer: `Didn't sign up? Ignore this email &middot; <a href="${siteUrl()}/u/${p.token}" style="color:#ffffff;">Unsubscribe</a>`,
  });
  await send(p, "Your status link", html);
}

export async function sendMatchFound(p: Person, twin: Person) {
  const link = `${siteUrl()}/s/${p.token}`;
  const artists = await withPhotos(p.twin_artists);
  const hi = twin.name ? `Say Hi to ${esc(twin.name)}.` : "Say Hi Over Email.";
  const html = shell({
    overline: "Match found",
    emoji: "&#127881;",
    title: "We Found Your Match!",
    subtitle: hi,
    body: `${artistsCard(artists, p.twin_genre)}
      ${button(link, "See Who It Is")}
      <p style="margin:18px 0 0;font-size:14px;line-height:1.5;color:#9a9a9a;text-align:center;">You both agreed to share contact when you signed up. This button signs you in, no password needed.</p>`,
    footer: `Not them? <a href="${link}#report" style="color:#ffffff;">Report This Match</a> &middot; <a href="${siteUrl()}/u/${p.token}" style="color:#ffffff;">Unsubscribe</a>`,
  });
  await send(p, "We found your match 🎉", html);
}

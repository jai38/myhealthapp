// The Share Card PDF page (EM-01 §7), drawn from the same model as the image, with the design tokens' light
// colours (the card is always light, EM-OD-1). Every word is escaped. Pure.
import { themes } from '../../design/tokens';
import { t } from '../../design/strings';
import type { ShareModel } from './shareModel';

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

export function shareHtml(m: ShareModel): string {
  const c = themes.light.color;
  const line = (l: ShareModel['sections'][number]['lines'][number]) =>
    `<div class="item"><div class="row"><b>${esc(l.title)}</b>${l.trailing ? `<b>${esc(l.trailing)}</b>` : ''}</div>${l.detail ? `<div class="sub">${esc(l.detail)}</div>` : ''}</div>`;
  const sections = m.sections
    .map(
      (s) =>
        `<section><h2>${esc(s.title)}</h2><div class="help">${esc(s.help)}</div>${s.lines.length > 0 ? s.lines.map(line).join('') : `<div class="sub">${esc(s.emptyText ?? '')}</div>`}</section>`,
    )
    .join('');
  const contact = m.contact
    ? `<section><h2>${esc(t('ecard.section.contact'))}</h2><div class="item">${m.contact.name ? `<b>${esc(m.contact.name)}</b>` : ''}<div class="sub">${esc([m.contact.relationship, m.contact.phone].filter(Boolean).join(' · '))}</div></div></section>`
    : '';
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>
body{font-family:-apple-system,Roboto,Arial,sans-serif;color:${c.text.primary};background:${c.bg.surface};margin:0;padding:32px}
.brand{color:${c.text.link};font-weight:700;font-size:14px;letter-spacing:.04em}
h1{font-size:28px;margin:4px 0 2px}h2{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:${c.text.secondary};margin:0}
section{border-top:1px solid ${c.bg.divider};padding-top:14px;margin-top:14px}
.help,.sub{color:${c.text.secondary};font-size:13px}.item{margin-top:8px;font-size:16px}.row{display:flex;justify-content:space-between;gap:12px}
.blood{display:inline-block;background:${c.bg.tintBlue};border-radius:999px;padding:4px 12px;font-weight:700;margin-top:6px}
footer{border-top:1px solid ${c.bg.divider};margin-top:18px;padding-top:12px;color:${c.text.secondary};font-size:12px}
</style></head><body>
<div class="brand">${esc(t('brand.name'))}</div><div class="sub">${esc(m.title)}</div>
${m.name ? `<h1>${esc(m.name)}</h1>` : ''}${m.born ? `<div>${esc(m.born)}</div>` : ''}${m.gender ? `<div>${esc(m.gender)}</div>` : ''}<div class="blood">${esc(m.bloodGroup)}</div>
${sections}${contact}
<footer>${esc(m.footer)}</footer></body></html>`;
}

// Builds the downloadable menu PDF with the same layout as the printed menu card:
//   page 1 (food):   Breakfast, Toasties, Cakes  |  Sandwiches, Paninis, Salads
//   page 2 (drinks): Hot drinks, Bites           |  Cold drinks, Juices, Snacks
// Every page has the VIENNA KONDITOREI header, two columns with a red line between
// them, and the QR code with @vienna.konditorei at the bottom.
// It always uses the current menu data, so new items and prices appear automatically.
// Categories added in the admin portal are placed in the column with the most room.
import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import * as FONTS from './fonts.mjs';

const RED = '#C0392B';
const INK = '#1C1B19';
const PAPER = '#F5F2EC';
const DESC = '#3D3A35';
const LEADER = '#6F6A62';

const PAGE_W = 595.28; // A4 in points
const PAGE_H = 841.89;
const MARGIN_X = 40;
const GAP = 44;
const COL_W = (PAGE_W - MARGIN_X * 2 - GAP) / 2;
const COL_TOP = 144;     // below the header
const COL_BOTTOM = 752;  // above the QR code
const MIN_SCALE = 0.72;
const MAX_SCALE = 1.1;

const QR_URL = 'https://www.instagram.com/vienna.konditorei/';
const HANDLE = '@VIENNA.KONDITOREI';

// The card's layout. "id" is a whole category; "id:n" is only group n of that
// category, shown as its own small section. Categories not listed here (like Seasonal)
// go to the column with the most room.
const PLAN = [
  [['breakfast', 'toasties', 'cakes'], ['sandwiches', 'paninis', 'salads']],
  [['hot-drinks'], ['cold-drinks', 'juices', 'bites']],
];
// Sub headings the printed card leaves out (the items are listed without them).
const HIDDEN_GROUP_TITLES = new Set(['tea', 'iced', 'soft drinks']);

const TEXT = {
  en: { note: 'Prices in euros. Ask our staff about allergens.', special: 'Special', title: 'Menu' },
  nl: { note: "Prijzen in euro's. Vraag ons team naar allergenen.", special: 'Special', title: 'Menu' },
};

function formatPrice(value, lang) {
  if (value === null || value === undefined || value === '') return '';
  const n = Number(value).toFixed(2);
  return lang === 'nl' ? n.replace('.', ',') : n;
}

const pick = (pair, lang) => (pair ? pair[lang] || pair.en || pair.nl || '' : '');

// ---------------------------------------------------------------------------
// Turn the menu into sections per column, following PLAN.
// ---------------------------------------------------------------------------
function planSections(menu) {
  const cats = new Map((menu.categories || []).map((c) => [c.id, c]));
  const usedCats = new Set();
  const usedGroups = new Set(); // "id:n"

  function section(token) {
    const [id, n] = token.split(':');
    const cat = cats.get(id);
    if (!cat) return null;
    if (n === undefined) {
      usedCats.add(id);
      return { kind: 'category', cat, groups: (cat.groups || []).filter((g) => g.items && g.items.length) };
    }
    const group = (cat.groups || [])[Number(n)];
    usedGroups.add(token);
    if (!group || !group.items || !group.items.length) return null;
    // a group without its own title is shown under the category's name
    if (!group.title || !(group.title.en || group.title.nl)) return { kind: 'category', cat, groups: [group] };
    return { kind: 'group', cat, group };
  }

  const pages = PLAN.map((cols) => cols.map((tokens) => tokens.map(section).filter(Boolean)));

  // Anything not in the plan (new categories, or extra groups of a split category).
  const leftovers = [];
  for (const cat of menu.categories || []) {
    const split = PLAN.flat(2).some((t) => t.startsWith(cat.id + ':'));
    if (split) {
      (cat.groups || []).forEach((g, i) => {
        if (!usedGroups.has(`${cat.id}:${i}`) && g.items && g.items.length) leftovers.push({ kind: 'group', cat, group: g });
      });
    } else if (!usedCats.has(cat.id)) {
      const groups = (cat.groups || []).filter((g) => g.items && g.items.length);
      if (groups.length) leftovers.push({ kind: 'category', cat, groups });
    }
  }
  return { pages, leftovers };
}

// ---------------------------------------------------------------------------
// Drawing
// ---------------------------------------------------------------------------
export function buildMenuPdf(menu, lang = 'en') {
  return new Promise((resolve, reject) => {
    const t = TEXT[lang] || TEXT.en;
    const doc = new PDFDocument({
      size: 'A4',
      margin: 0,
      font: null, // only our own embedded fonts
      autoFirstPage: false,
      info: { Title: 'Vienna Konditorei ' + t.title, Author: 'Vienna Konditorei' },
      lang: lang === 'nl' ? 'nl-NL' : 'en-GB',
    });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    for (const [name, b64] of Object.entries(FONTS)) doc.registerFont(name, Buffer.from(b64, 'base64'));

    const qr = QRCode.create(QR_URL, { errorCorrectionLevel: 'M' }).modules;

    // ---- sizes at a given scale ----
    const size = (s) => ({
      catTitle: 22 * s,
      catGap: 14 * s,
      groupTitle: 15 * s,
      name: 11.5 * s,
      desc: 8.2 * s,
      rowGap: 4 * s,
      note: 8.2 * s,
    });

    // ---- measuring (heights) ----
    function itemParts(item, z) {
      const price = formatPrice(item.price, lang);
      const desc = pick(item.desc, lang);
      // Like "Cake of the day ... ASK OUR STAFF" on the card: a short text in the price spot.
      const priceText = price || (desc && desc.length <= 28 ? desc.toUpperCase() : '');
      const descBelow = price || !priceText ? desc : '';
      doc.font('displayBold').fontSize(priceText === price ? z.name : z.name * 0.82);
      const priceW = priceText ? doc.widthOfString(priceText, { characterSpacing: 0.3 }) : 0;
      return { price, priceText, priceW, descBelow };
    }

    function itemHeight(item, z) {
      if (item.highlight) return highlightHeight(item, z);
      const p = itemParts(item, z);
      doc.font('displayBold').fontSize(z.name);
      const nameMax = COL_W - (p.priceW ? p.priceW + 18 : 0);
      let h = doc.heightOfString(String(item.name).toUpperCase(), { width: nameMax, characterSpacing: 0.4, lineGap: -1 });
      if (p.descBelow) {
        doc.font('body').fontSize(z.desc);
        h += doc.heightOfString(p.descBelow, { width: COL_W, lineGap: 0.5 }) + 0.5;
      }
      return h + z.rowGap;
    }

    function highlightHeight(item, z) {
      const desc = pick(item.desc, lang);
      let h = 12 * (z.name / 11.5) * 2 + z.name * 1.2;
      if (desc) { doc.font('body').fontSize(z.desc); h += doc.heightOfString(desc, { width: COL_W - 30 }) + 2; }
      return h + z.rowGap * 2;
    }

    function headingHeight(sec, z) {
      if (sec.kind === 'category') {
        let h = z.catTitle * 1.05 + 9;
        if (pick(sec.cat.note, lang)) h += z.note * 1.35;
        return h;
      }
      let h = z.groupTitle * 1.1 + 4;
      if (pick(sec.group.note, lang)) h += z.note * 1.35;
      return h;
    }

    function groupTitleShown(group) {
      const title = pick(group.title, 'en');
      return title && !HIDDEN_GROUP_TITLES.has(title.trim().toLowerCase());
    }

    // A section is drawn as a list of blocks, so it can continue in the next column if needed.
    function sectionBlocks(sec) {
      const blocks = [{ type: 'heading', sec }];
      const groups = sec.kind === 'category' ? sec.groups : [sec.group];
      groups.forEach((g, i) => {
        if (sec.kind === 'category' && i > 0 && groupTitleShown(g)) blocks.push({ type: 'groupTitle', group: g });
        g.items.forEach((item) => blocks.push({ type: 'item', item }));
      });
      return blocks;
    }

    function blockHeight(b, z) {
      if (b.type === 'heading') return headingHeight(b.sec, z);
      if (b.type === 'groupTitle') {
        let h = z.groupTitle * 1.1 + 6 + z.rowGap;
        if (pick(b.group.note, lang)) h += z.note * 1.35;
        return h;
      }
      return itemHeight(b.item, z);
    }

    function columnHeight(sections, z) {
      let h = 0;
      sections.forEach((sec, i) => {
        if (i > 0) h += z.catGap;
        for (const b of sectionBlocks(sec)) h += blockHeight(b, z);
      });
      return h;
    }

    // ---- page furniture ----
    function header() {
      doc.rect(0, 0, PAGE_W, PAGE_H).fill(PAPER);
      doc.font('displayBold').fontSize(58).fillColor(INK);
      const logo = 'VIENNA';
      const lw = doc.widthOfString(logo, { characterSpacing: 5 }) - 5;
      doc.text(logo, (PAGE_W - lw) / 2, 34, { characterSpacing: 5, lineBreak: false });
      doc.font('bodyMedium').fontSize(7.5);
      const sub = 'KONDITOREI';
      const sw = doc.widthOfString(sub, { characterSpacing: 3.2 }) - 3.2;
      doc.text(sub, (PAGE_W - sw) / 2, 104, { characterSpacing: 3.2, lineBreak: false });
    }

    function footer() {
      // QR code in red, centred, with the Instagram handle under it
      const qrSize = 42;
      const cell = qrSize / qr.size;
      const qx = (PAGE_W - qrSize) / 2;
      const qy = PAGE_H - 82;
      doc.save().fillColor(RED);
      for (let r = 0; r < qr.size; r++) {
        for (let c = 0; c < qr.size; c++) {
          if (qr.data[r * qr.size + c]) doc.rect(qx + c * cell, qy + r * cell, cell + 0.05, cell + 0.05);
        }
      }
      doc.fill().restore();
      doc.font('displayBold').fontSize(6.6);
      const hw = doc.widthOfString(HANDLE, { characterSpacing: 0.6 });
      const iconW = 6.6;
      const startX = (PAGE_W - hw - iconW - 4) / 2;
      const hy = qy + qrSize + 6;
      // small Instagram icon
      doc.save().lineWidth(0.7).strokeColor(RED);
      doc.roundedRect(startX, hy - 0.2, iconW, iconW, 1.8).stroke();
      doc.circle(startX + iconW / 2, hy - 0.2 + iconW / 2, 1.5).stroke();
      doc.restore();
      doc.fillColor(RED).text(HANDLE, startX + iconW + 4, hy, { characterSpacing: 0.6, lineBreak: false });
      doc.font('body').fontSize(6.5).fillColor(DESC);
      const nw = doc.widthOfString(t.note);
      doc.text(t.note, (PAGE_W - nw) / 2, hy + 10, { lineBreak: false });
    }

    function divider(bottom) {
      const x = PAGE_W / 2;
      doc.moveTo(x, COL_TOP - 4).lineTo(x, Math.max(bottom, COL_TOP + 40)).lineWidth(0.9).strokeColor(RED).stroke();
    }

    // ---- block drawing ----
    function drawHeading(sec, x, y, z) {
      if (sec.kind === 'category') {
        const title = pick(sec.cat.title, lang).toUpperCase();
        doc.font('display').fontSize(z.catTitle).fillColor(RED);
        doc.text(title, x, y, { characterSpacing: 0.6, lineBreak: false });
        const tw = doc.widthOfString(title, { characterSpacing: 0.6 });
        const uy = y + z.catTitle * 1.02;
        doc.moveTo(x, uy).lineTo(x + Math.min(tw + 4, COL_W), uy).lineWidth(1).strokeColor(RED).stroke();
        let h = z.catTitle * 1.05 + 9;
        const note = pick(sec.cat.note, lang);
        if (note) {
          doc.font('body').fontSize(z.note).fillColor(DESC).text(note, x, y + h - 6, { lineBreak: false });
          h += z.note * 1.35;
        }
        return h;
      }
      return drawGroupTitle(sec.group, x, y, z, false);
    }

    function drawGroupTitle(group, x, y, z, spaced) {
      const top = y + (spaced ? 6 : 0);
      doc.font('display').fontSize(z.groupTitle).fillColor(RED);
      doc.text(pick(group.title, lang).toUpperCase(), x, top, { characterSpacing: 0.5, lineBreak: false });
      let h = z.groupTitle * 1.1 + 4 + (spaced ? 6 : 0);
      const note = pick(group.note, lang);
      if (note) {
        doc.font('body').fontSize(z.note).fillColor(DESC).text(note, x, y + h - 3, { lineBreak: false });
        h += z.note * 1.35;
      }
      return h + (spaced ? z.rowGap : 0);
    }

    function drawItem(item, x, y, z) {
      if (item.highlight) return drawHighlight(item, x, y, z);
      const p = itemParts(item, z);
      const name = String(item.name).toUpperCase();
      const isSpecial = name.trim() === 'SPECIAL';
      doc.font('displayBold').fontSize(z.name).fillColor(isSpecial ? RED : INK);
      const nameMax = COL_W - (p.priceW ? p.priceW + 18 : 0);
      const nameH = doc.heightOfString(name, { width: nameMax, characterSpacing: 0.4, lineGap: -1 });
      doc.text(name, x, y, { width: nameMax, characterSpacing: 0.4, lineGap: -1 });
      if (p.priceText) {
        const small = p.priceText !== p.price;
        doc.font('displayBold').fontSize(small ? z.name * 0.82 : z.name).fillColor(INK);
        const px = x + COL_W - p.priceW;
        doc.text(p.priceText, px, y + (small ? z.name * 0.12 : 0), { characterSpacing: 0.3, lineBreak: false });
        if (nameH < z.name * 1.6) {
          doc.font('displayBold').fontSize(z.name);
          const nw = Math.min(doc.widthOfString(name, { characterSpacing: 0.4 }), nameMax);
          const lx1 = x + nw + 3;
          const lx2 = px - 3;
          const ly = y + z.name * 0.8;
          if (lx2 - lx1 > 6) {
            doc.save();
            doc.moveTo(lx1, ly).lineTo(lx2, ly).lineWidth(0.6).dash(0.6, { space: 1.5 }).strokeColor(LEADER).stroke();
            doc.restore();
          }
        }
      }
      let h = nameH;
      if (p.descBelow) {
        doc.font('body').fontSize(z.desc).fillColor(DESC);
        doc.text(p.descBelow, x, y + h + 0.5, { width: COL_W, lineGap: 0.5 });
        h += doc.heightOfString(p.descBelow, { width: COL_W, lineGap: 0.5 }) + 0.5;
      }
      return h + z.rowGap;
    }

    // "SPECIAL BITTERBALLEN 9.50 / 6 pieces with mustard" in a red box with cut corners
    function drawHighlight(item, x, y, z) {
      const desc = pick(item.desc, lang);
      const h = highlightHeight(item, z) - z.rowGap * 2;
      const top = y + z.rowGap;
      const bx = x + 4;
      const bw = COL_W - 8;
      const r = 6;
      doc.save().lineWidth(0.9).strokeColor(RED);
      doc.moveTo(bx + r, top).lineTo(bx + bw - r, top)
        .quadraticCurveTo(bx + bw - r, top + r, bx + bw, top + r).lineTo(bx + bw, top + h - r)
        .quadraticCurveTo(bx + bw - r, top + h - r, bx + bw - r, top + h).lineTo(bx + r, top + h)
        .quadraticCurveTo(bx + r, top + h - r, bx, top + h - r).lineTo(bx, top + r)
        .quadraticCurveTo(bx + r, top + r, bx + r, top).stroke();
      doc.restore();
      const label = (t.special + '  ').toUpperCase();
      const name = String(item.name).toUpperCase() + '  ';
      const price = formatPrice(item.price, lang);
      doc.font('displayBold').fontSize(z.name);
      const lw = doc.widthOfString(label, { characterSpacing: 0.4 });
      const nw = doc.widthOfString(name, { characterSpacing: 0.4 });
      const pw = doc.widthOfString(price, { characterSpacing: 0.3 });
      let lx = bx + (bw - lw - nw - pw) / 2;
      const ty = top + 12 * (z.name / 11.5);
      doc.fillColor(RED).text(label, lx, ty, { characterSpacing: 0.4, lineBreak: false });
      lx += lw;
      doc.fillColor(INK).text(name, lx, ty, { characterSpacing: 0.4, lineBreak: false });
      lx += nw;
      doc.text(price, lx, ty, { characterSpacing: 0.3, lineBreak: false });
      if (desc) {
        doc.font('body').fontSize(z.desc).fillColor(DESC);
        doc.text(desc, bx + 15, ty + z.name * 1.2, { width: bw - 30, align: 'center' });
      }
      return h + z.rowGap * 2;
    }

    // ---- flowing sections into the two columns of a page ----
    // Returns sections (or parts of them) that did not fit, so they continue on the next page.
    // cols: two lists of entries { sec, blocks }.
    function drawPage(cols, z) {
      header();
      footer();
      let lowest = COL_TOP;
      const carry = [];
      let pending = []; // overflow from the left column goes to the top of the right column
      cols.forEach((sections, ci) => {
        const x = MARGIN_X + ci * (COL_W + GAP);
        let y = COL_TOP;
        const queue = pending.concat(sections);
        pending = [];
        queue.forEach((entry, si) => {
          if (pending.length) { pending.push(entry); return; }
          if (si > 0 && y > COL_TOP) y += z.catGap;
          const blocks = entry.blocks.slice();
          // keep a heading together with its first item
          while (blocks.length) {
            const b = blocks[0];
            let need = blockHeight(b, z);
            if (b.type !== 'item' && blocks[1]) need += blockHeight(blocks[1], z);
            if (y + need > COL_BOTTOM && y > COL_TOP) {
              // continue in the next column, with the section heading repeated
              const rest = blocks[0].type === 'heading' ? blocks : [{ type: 'heading', sec: entry.sec }].concat(blocks);
              pending.push({ sec: entry.sec, blocks: rest });
              break;
            }
            blocks.shift();
            if (b.type === 'heading') y += drawHeading(b.sec, x, y, z);
            else if (b.type === 'groupTitle') y += drawGroupTitle(b.group, x, y, z, true);
            else y += drawItem(b.item, x, y, z);
          }
        });
        lowest = Math.max(lowest, y);
        if (ci === cols.length - 1) carry.push(...pending);
      });
      divider(Math.min(lowest, COL_BOTTOM));
      return carry;
    }

    // ---- layout ----
    const { pages, leftovers } = planSections(menu);
    const z1 = size(1);
    // New categories go to the column with the most room.
    for (const sec of leftovers) {
      let best = null;
      pages.forEach((cols) => cols.forEach((col) => {
        const h = columnHeight(col, z1);
        if (!best || h < best.h) best = { col, h };
      }));
      best.col.push(sec);
    }

    const avail = COL_BOTTOM - COL_TOP;
    const entries = (secs) => secs.map((sec) => ({ sec, blocks: sectionBlocks(sec) }));
    let carry = [];
    pages.forEach((cols) => {
      // Biggest text size at which both columns fit (text does not shrink exactly in proportion).
      const tallestAt = (sc) => Math.max(...cols.map((c) => columnHeight(c, size(sc))), 1);
      let s = Math.max(MIN_SCALE, Math.min(MAX_SCALE, avail / tallestAt(1)));
      while (s > MIN_SCALE && tallestAt(s) > avail - 2) s = Math.max(MIN_SCALE, s - 0.01);
      doc.addPage();
      // anything that did not fit on the previous page starts this page's left column
      carry = drawPage([carry.concat(entries(cols[0])), entries(cols[1])], size(s));
    });
    // Very long menus: extra pages with the same header until everything is drawn.
    let guard = 0;
    while (carry.length && guard++ < 6) {
      doc.addPage();
      carry = drawPage([carry, []], size(MIN_SCALE));
    }
    doc.end();
  });
}

export const cardStyles = {
  parchment: {paper: '#f7ead3', border: '#8a5534', ink: '#38271e', muted: '#684e39'},
  indigo: {paper: '#e8edf7', border: '#38527a', ink: '#172846', muted: '#384969'},
  night: {paper: '#30221e', border: '#d19d69', ink: '#fff1d9', muted: '#e7c4a3'},
};

const rankOrder = ['player', 'puzzler', 'inventor', 'erudite', 'expert', 'master'];
const topicArtOrder = ['logic', 'history', 'arithmetic', 'algebra', 'geometry', 'combinatorics', 'measurement', 'language'];

export function awardFor(points, total, topics) {
  const tier = total > 0 ? Math.floor(points * rankOrder.length / total) : 0;
  const rank = rankOrder[Math.max(1, Math.min(rankOrder.length, tier)) - 1];
  const strong = [...topics].filter(({points, total}) => points >= 2 && points / total >= .75)
    .sort((a, b) => b.points - a.points || b.points / b.total - a.points / a.total);
  return {rank, topic: strong[0]?.topic ?? null};
}

export function clockDisplay(milliseconds) {
  const seconds = Math.ceil(Math.max(0, milliseconds) / 1000);
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return {seconds, angle: remainder * 6, text: `${minutes}:${String(remainder).padStart(2, '0')}`};
}

export function recipientName(value) {
  if (/[<>]/u.test(value)) return null;
  return Array.from(value.normalize('NFC').replace(/[\p{Cc}\p{Cf}]/gu, '').replace(/\s+/gu, ' ').trim())
    .slice(0, 60).join('');
}

export function socialShareLinks(url, text) {
  return [
    ['Telegram', 'telegram.svg', 'https://t.me/share/url', {url, text}],
    ['ВКонтакте', 'vk.svg', 'https://vk.com/share.php', {url, title: text}],
    ['WhatsApp', 'whatsapp.svg', 'https://api.whatsapp.com/send', {text: `${text}\n${url}`}],
    ['Facebook', 'facebook.svg', 'https://www.facebook.com/sharer/sharer.php', {u: url}],
  ].map(([name, icon, endpoint, fields]) => ({
    name, icon, href: `${endpoint}?${new URLSearchParams(fields)}`,
  }));
}

function fitLine(context, label, x, y, width, maxSize, font = 'Georgia, serif') {
  let size = maxSize;
  context.font = `${size}px ${font}`;
  while (context.measureText(label).width > width && size > 12) {
    size -= 2;
    context.font = `${size}px ${font}`;
  }
  context.fillText(label, x, y, width);
}

function drawSprite(context, sheet, index, columns, x, y, size) {
  const width = sheet.naturalWidth / columns;
  const height = sheet.naturalHeight / 2;
  context.drawImage(sheet, (index % columns) * width, Math.floor(index / columns) * height,
    width, height, x, y, size, size);
}

function drawComic(context, palette, art) {
  if (!art.portraits) return;
  const x = 838;
  const y = 321;
  const width = 280;
  const height = 207;
  context.fillStyle = '#f2dfb9';
  context.fillRect(x, y, width, height);
  context.strokeStyle = palette.border;
  context.lineWidth = 1.5;
  context.strokeRect(x, y, width, height);
  const topicIndex = topicArtOrder.indexOf(art.topicKey);
  const hasProp = art.props && topicIndex !== -1;
  const rankIndex = rankOrder.indexOf(art.rankKey);
  drawSprite(context, art.portraits, rankIndex, 3, x + (hasProp ? 5 : 39), y + 5, 197);
  if (hasProp) drawSprite(context, art.props, topicIndex, 4, x + 194, y + 101, 80);
}

export function drawAwardCard(canvas, {style, logo, journal, game, rank, topic, score, rounds, mode, recipient, art = {}}) {
  canvas.width = 1200;
  canvas.height = 700;
  const c = canvas.getContext('2d');
  const palette = cardStyles[style];
  c.fillStyle = palette.paper;
  c.fillRect(0, 0, 1200, 700);

  c.strokeStyle = palette.border;
  c.lineWidth = 3;
  c.strokeRect(28, 28, 1144, 644);
  c.lineWidth = 1;
  c.strokeRect(39, 39, 1122, 622);
  c.beginPath();
  c.moveTo(82, 148);
  c.lineTo(1118, 148);
  c.moveTo(82, 551);
  c.lineTo(1118, 551);
  c.stroke();

  for (const [x, y] of [[57,57], [1143,57], [57,643], [1143,643]]) {
    c.save();
    c.translate(x, y);
    c.rotate(Math.PI / 4);
    c.fillStyle = palette.border;
    c.fillRect(-4, -4, 8, 8);
    c.restore();
  }

  if (logo) {
    c.save();
    c.beginPath();
    c.arc(246, 351, 146, 0, Math.PI * 2);
    c.clip();
    c.drawImage(logo, 100, 205, 292, 292);
    c.restore();
  }

  c.fillStyle = palette.muted;
  fitLine(c, journal, 82, 105, 700, 31);
  c.textAlign = 'right';
  fitLine(c, game, 1118, 105, 300, 25, 'system-ui, sans-serif');
  c.textAlign = 'left';

  if (recipient) {
    c.fillStyle = palette.muted;
    fitLine(c, recipient, 450, 231, 650, 35);
  }
  c.fillStyle = palette.ink;
  fitLine(c, rank, 450, recipient ? 307 : 286, 650, 62);
  c.fillStyle = palette.muted;
  if (topic) fitLine(c, topic, 452, recipient ? 353 : 334, art.portraits ? 369 : 640, 28, 'system-ui, sans-serif');
  c.fillStyle = palette.border;
  fitLine(c, score, 442, 485, art.portraits ? 379 : 655, 108);
  drawComic(c, palette, art);

  c.fillStyle = palette.muted;
  fitLine(c, rounds, 82, 613, 800, 26, 'system-ui, sans-serif');
  c.textAlign = 'right';
  fitLine(c, mode, 1118, 613, 220, 25, 'system-ui, sans-serif');
}

export function cardPNG(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('PNG export failed')), 'image/png');
  });
}

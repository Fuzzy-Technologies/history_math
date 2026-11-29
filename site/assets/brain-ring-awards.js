export const cardStyles = {
  parchment: {paper: '#f7ead3', border: '#8a5534', ink: '#38271e', muted: '#684e39', seal: '#ead0a5'},
  copper: {paper: '#f1dac8', border: '#93492f', ink: '#3c2620', muted: '#714c3d', seal: '#eac2a7'},
  night: {paper: '#30221e', border: '#d19d69', ink: '#fff1d9', muted: '#e7c4a3', seal: '#49332b'},
};

export function awardFor(points, total, topics) {
  const ratio = total > 0 ? points / total : 0;
  const rank = ratio === 1 ? 'master' : ratio >= .75 ? 'expert' : ratio >= .5 ? 'solver' : 'player';
  const strong = [...topics].filter(({points, total}) => points >= 2 && points / total >= .75)
    .sort((a, b) => b.points - a.points || b.points / b.total - a.points / a.total);
  return {rank, topic: strong[0]?.topic ?? null};
}

export function stopwatchDegrees(elapsedMilliseconds) {
  return Math.max(0, elapsedMilliseconds) * 360 / 60000;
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

function medal(context, x, y, color) {
  context.strokeStyle = color;
  context.lineWidth = 1.5;
  for (let radius = 114; radius <= 142; radius += 14) {
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.stroke();
  }
  for (let i = 0; i < 32; i += 1) {
    const angle = i * Math.PI / 16;
    context.beginPath();
    context.moveTo(x + 143 * Math.cos(angle), y + 143 * Math.sin(angle));
    context.lineTo(x + 155 * Math.cos(angle), y + 155 * Math.sin(angle));
    context.stroke();
  }
}

export function drawAwardCard(canvas, {style, logo, journal, game, rank, topic, score, rounds, mode}) {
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

  c.fillStyle = palette.seal;
  c.beginPath();
  c.arc(249, 351, 111, 0, Math.PI * 2);
  c.fill();
  medal(c, 249, 351, palette.border);
  if (logo) {
    c.save();
    c.beginPath();
    c.arc(249, 351, 105, 0, Math.PI * 2);
    c.clip();
    c.drawImage(logo, 144, 246, 210, 210);
    c.restore();
  }

  c.fillStyle = palette.muted;
  fitLine(c, journal, 82, 105, 700, 31);
  c.textAlign = 'right';
  fitLine(c, game, 1118, 105, 300, 25, 'system-ui, sans-serif');
  c.textAlign = 'left';

  c.fillStyle = palette.ink;
  fitLine(c, rank, 450, 272, 650, 65);
  c.fillStyle = palette.muted;
  if (topic) fitLine(c, topic, 452, 321, 640, 30, 'system-ui, sans-serif');
  c.fillStyle = palette.border;
  fitLine(c, score, 442, 472, 655, 115);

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

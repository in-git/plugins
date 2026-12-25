import QRCode from 'qrcode';

export function encodeQr(text) {
  const { size, data } = QRCode.create(text, { errorCorrectionLevel: 'L' }).modules;
  return Array.from({ length: size }, (_, r) => data.subarray(r * size, (r + 1) * size));
}

export function qrDataUrl(text, border = 2) {
  const modules = encodeQr(text);
  const size = modules.length;
  const dim = size + border * 2;
  let path = '';
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (modules[r][c] === 1) path += `M${c + border},${r + border}h1v1h-1z`;
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}" shape-rendering="crispEdges"><rect width="${dim}" height="${dim}" fill="#fff"/><path d="${path}" fill="#000"/></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

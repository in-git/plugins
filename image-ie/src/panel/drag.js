export function isDraggableImage(target) {
  const el = target && target.nodeType === 1 ? target : null;
  if (!el) return false;
  const tag = String(el.tagName || '').toLowerCase();
  if (tag === 'img' || tag === 'picture' || tag === 'image') return true;
  if (tag === 'a' && typeof el.querySelector === 'function') return !!el.querySelector('img, picture');
  return false;
}

export function extractImageUrls(dt) {
  const urls = [];
  try {
    const html = dt.getData('text/html') || '';
    const re = /<img\b[^>]*>/gi;
    const attr = (name, source) => {
      const m = new RegExp('(?:^|\\s)' + name + '\\s*=\\s*(["\'])([\\s\\S]*?)\\1', 'i').exec(source);
      return m ? m[2].replace(/&amp;/g, '&') : '';
    };
    let tag;
    while ((tag = re.exec(html)) !== null && urls.length < 20) {
      const source = tag[0];
      const lazy = attr('data-src', source) || attr('data-original', source);
      const src = attr('src', source);
      const srcset = attr('srcset', source);
      let chosen = lazy || src;
      if (!chosen && srcset) {
        const parts = srcset.split(',').map((v) => v.trim()).filter(Boolean);
        if (parts.length) chosen = parts[parts.length - 1].split(/\s+/)[0];
      }
      if (chosen) urls.push(chosen);
    }
  } catch (err) { /* 忽略 */ }

  if (!urls.length) {
    try {
      const uri = dt.getData('text/uri-list') || '';
      urls.push(...uri.split(/\r?\n/).map((v) => v.trim()).filter((v) => v && v.charAt(0) !== '#'));
    } catch (err) { /* 忽略 */ }
  }

  if (!urls.length) {
    const plain = (dt.getData('text/plain') || '').trim();
    if (/^(https?:|data:image|blob:)/i.test(plain)
      || /\.(png|jpe?g|gif|webp|svg|avif|bmp)(\?|#|$)/i.test(plain)) {
      urls.push(plain);
    }
  }
  return urls;
}

// 仅接收浏览器内拖拽的图片，忽略从系统拖入的文件
export function collectBrowserImages(dt) {
  const types = Array.from((dt && dt.types) || []);
  if (types.includes('Files')) return [];
  return extractImageUrls(dt).map((url) => ({ origin: 'browser', url }));
}

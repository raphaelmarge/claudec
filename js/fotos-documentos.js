/* Fotos das propostas e dos PDFs. Apenas apresentação, sem alterar o catálogo. */
(function () {
  'use strict';
  function keyFor(src) {
    return String(src || '').split(/[?#]/, 1)[0].replace(/^\.\//, '');
  }

  // Uma foto antiga pode ter sido reutilizada em dois produtos. A correção
  // só vale para o código e o endereço auditados, nunca para uma foto nova.
  function source(src, codigo) {
    const sources = window.TORQUE_SOURCE;
    const original = codigo && sources && Object.prototype.hasOwnProperty.call(sources, codigo) && sources[codigo];
    return src && original && original.file && original.url && keyFor(original.url) === keyFor(src)
      ? original.file : src;
  }

  function base(src) {
    const map = window.TORQUE_STUDIO;
    const key = keyFor(src);
    return map && Object.prototype.hasOwnProperty.call(map, key) ? map[key] : '';
  }

  function thumb(src, esc) {
    if (!src) return '<span class="qd__thumb qd__thumb--ph"></span>';
    const prefix = base(src);
    const url = prefix ? prefix + '-720.webp' : src;
    const fallback = prefix ? ' data-quote-original="' + esc(src) + '"' : '';
    // Dimensões intrínsecas limitadas também conservam a proporção no html2canvas.
    return '<img class="qd__thumb" style="width:auto;height:auto;max-width:48px;max-height:48px;object-fit:contain" src="' +
      esc(url) + '"' + fallback + ' alt="" onerror="if(this.dataset.quoteOriginal){this.src=this.dataset.quoteOriginal;delete this.dataset.quoteOriginal}else{this.style.visibility=\'hidden\'}">';
  }

  function ready(el) {
    return Promise.all(Array.from(el.querySelectorAll('img')).map(img => {
      if (img.complete) return;
      return new Promise(resolve => {
        const finish = () => {
          clearTimeout(deadline);
          img.removeEventListener('load', finish);
          img.removeEventListener('error', check);
          resolve();
        };
        // O primeiro erro pode disparar o carregamento da foto original.
        const check = () => { if (img.complete) finish(); };
        const deadline = setTimeout(finish, 6000);
        img.addEventListener('load', finish);
        img.addEventListener('error', check);
        check();
      });
    }));
  }

  // Um catálogo pode conter centenas de itens. Cada imagem é liberada logo após
  // gerar a pequena reprodução em JPEG para a coluna de 16 mm da página A4.
  function jpeg(src) {
    return new Promise(resolve => {
      const img = new Image();
      const finish = data => {
        clearTimeout(timer);
        img.onload = img.onerror = null;
        img.removeAttribute('src');
        resolve(data);
      };
      const timer = setTimeout(() => finish(null), 6000);
      img.crossOrigin = 'anonymous';
      img.onerror = () => finish(null);
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const side = 160;
        canvas.width = canvas.height = side;
        try {
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#fff';
          ctx.fillRect(0, 0, side, side);
          const ratio = side / Math.max(img.naturalWidth, img.naturalHeight);
          const w = img.naturalWidth * ratio, h = img.naturalHeight * ratio;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, (side - w) / 2, (side - h) / 2, w, h);
          const encoded = canvas.toDataURL('image/jpeg', .86);
          finish(encoded.startsWith('data:image/jpeg;base64,') ? encoded : null);
        } catch (_) { finish(null); }
        finally { canvas.width = canvas.height = 1; }
      };
      img.src = src;
    });
  }
  async function catalog(src) {
    if (!src) return null;
    const prefix = base(src);
    if (prefix) {
      const photo = await jpeg(prefix + '-360.webp');
      if (photo) return photo;
    }
    return jpeg(src);
  }

  window.TorqueDocumentos = { source, base, thumb, ready, catalog };
})();

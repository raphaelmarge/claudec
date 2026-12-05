/* Galeria da ficha pública dos equipamentos Torque Fitness. */
(function () {
  'use strict';

  let bubble;
  let dialog;

  function element(tag, className, label) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (label) node.textContent = label;
    return node;
  }

  function mediaURL(value) {
    if (typeof value !== 'string' || !value.trim()) return null;
    try {
      const url = new URL(value.trim(), document.baseURI);
      const local = url.protocol === 'http:' && url.origin === location.origin;
      if ((url.protocol === 'https:' || local) && !url.username && !url.password) return url;
    } catch (_) { /* A mídia inválida não participa da galeria. */ }
    return null;
  }

  function photoURL(value) {
    if (typeof value === 'string' && /^data:image\/(png|jpeg|webp|gif|avif);base64,/i.test(value)) return value;
    return mediaURL(value)?.href || '';
  }

  function videoSource(value) {
    if (typeof value !== 'string' || !value.trim()) return null;
    let id = value.trim();
    if (!/^[\w-]{11}$/.test(id)) {
      const bareYouTube = /^(?:(?:www|m)\.)?(?:youtu\.be|youtube\.com|youtube-nocookie\.com)\//i;
      const url = mediaURL(bareYouTube.test(id) ? 'https://' + id : id);
      if (!url) return null;
      const host = url.hostname.toLowerCase().replace(/^(www\.|m\.)/, '');
      if (host === 'youtu.be') id = url.pathname.split('/')[1];
      else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
        const parts = url.pathname.split('/');
        id = parts[1] === 'watch' ? url.searchParams.get('v')
          : ['embed', 'shorts', 'live'].includes(parts[1]) ? parts[2] : '';
      } else if (/\.(mp4|webm)$/i.test(url.pathname)) {
        return { url: url.href };
      } else return null;
    }
    return id && /^[\w-]{11}$/.test(id) ? { id, url: 'https://www.youtube.com/watch?v=' + id } : null;
  }

  function photo(src, alt, lazy) {
    const img = element('img');
    img.alt = alt;
    img.decoding = 'async';
    if (lazy) img.loading = 'lazy';
    img.src = src;
    return img;
  }

  function dismissVideo(restoreFocus) {
    if (!dialog) return;
    const active = dialog;
    dialog = null;
    const video = active.querySelector('video');
    if (video) video.pause();
    active.close();
    active.remove();
    if (restoreFocus && bubble?.isConnected) bubble.focus({ preventScroll: true });
  }

  function close() {
    dismissVideo(false);
    bubble?.remove();
    bubble = null;
  }

  function showVideo(source, poster, name) {
    if (dialog) return;
    bubble?.querySelector('video')?.pause();
    dialog = element('dialog', 'tpg-video');
    dialog.setAttribute('aria-label', 'Demonstração de ' + name);
    const heading = element('div', 'tpg-video__head');
    const title = element('strong', '', name);
    const dismiss = element('button', 'tpg-video__close', '×');
    dismiss.type = 'button';
    dismiss.setAttribute('aria-label', 'Fechar vídeo');
    dismiss.addEventListener('click', () => dismissVideo(true));
    heading.append(title, dismiss);

    let player;
    if (source.id) {
      player = element('iframe');
      player.title = 'Demonstração de ' + name;
      player.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
      player.allowFullscreen = true;
      player.referrerPolicy = 'strict-origin-when-cross-origin';
      player.src = 'https://www.youtube-nocookie.com/embed/' + source.id
        + '?playsinline=1&autoplay=1&mute=1&rel=0&cc_load_policy=1&cc_lang_pref=pt';
    } else {
      player = element('video');
      player.controls = true;
      player.muted = true;
      player.playsInline = true;
      player.autoplay = true;
      if (poster) player.poster = poster;
      player.src = source.url;
    }
    player.className = 'tpg-video__player';
    const direct = element('a', 'tpg-video__link', source.id ? 'Assistir no YouTube ↗' : 'Abrir vídeo em outra aba ↗');
    direct.href = source.url;
    direct.target = '_blank';
    direct.rel = 'noopener noreferrer';
    dialog.append(heading, player, direct);
    document.body.append(dialog);
    dialog.addEventListener('cancel', event => { event.preventDefault(); dismissVideo(true); });
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom) dismissVideo(true);
    });
    dialog.showModal();
    dismiss.focus({ preventScroll: true });
  }

  // O diálogo de vídeo tem prioridade sobre os atalhos globais da loja.
  window.addEventListener('keydown', event => {
    if (dialog && event.key === 'Escape') {
      event.preventDefault();
      event.stopImmediatePropagation();
      dismissVideo(true);
    }
  }, true);

  document.addEventListener('torque:motionchange', event => {
    if (event.detail?.paused) bubble?.querySelector('video')?.pause();
  });

  function addBubble(source, cover, name) {
    const canOpenDialog = typeof window.HTMLDialogElement === 'function'
      && typeof window.HTMLDialogElement.prototype.showModal === 'function';
    bubble = element(canOpenDialog ? 'button' : 'a', 'tpg-bubble');
    if (canOpenDialog) {
      bubble.type = 'button';
      bubble.setAttribute('aria-haspopup', 'dialog');
      bubble.addEventListener('click', () => showVideo(source, cover, name));
    } else {
      bubble.href = source.url;
      bubble.target = '_blank';
      bubble.rel = 'noopener noreferrer';
    }
    bubble.setAttribute('aria-label', 'Ver ' + name + ' em uso');
    const circle = element('span', 'tpg-bubble__circle');
    const preview = source.id ? 'https://i.ytimg.com/vi/' + source.id + '/mqdefault.jpg' : cover;
    if (preview) {
      const image = photo(preview, '', true);
      image.addEventListener('error', () => image.remove(), { once: true });
      circle.append(image);
    }
    // A amostra curta do arquivo direto é silenciosa. Player externo só abre ao toque.
    const motionPaused = matchMedia('(prefers-reduced-motion: reduce)').matches
      || document.documentElement.classList.contains('tf-motion-paused');
    if (!source.id && !motionPaused && !document.hidden && !navigator.connection?.saveData) {
      const clip = element('video');
      clip.muted = true;
      clip.playsInline = true;
      clip.autoplay = true;
      clip.setAttribute('aria-hidden', 'true');
      if (cover) clip.poster = cover;
      clip.addEventListener('timeupdate', () => { if (clip.currentTime >= 4) clip.pause(); });
      clip.addEventListener('error', () => clip.remove(), { once: true });
      clip.src = source.url;
      circle.append(clip);
    }
    circle.append(element('span', 'tpg-bubble__play'));
    bubble.append(circle, element('span', 'tpg-bubble__label', 'Ver em uso'));
    document.body.append(bubble);
  }

  function render(container, product) {
    close();
    const images = [...new Set([product.imagem, ...(Array.isArray(product.imagens) ? product.imagens : [])]
      .map(photoURL).filter(Boolean))];
    const name = product.nome || product.codigo || 'Equipamento';
    const source = videoSource(product.video);
    const gallery = element('div', 'tpg');
    const stage = element('div', 'tpg__stage');
    const noPhoto = () => element('span', 'tpg__no-photo', 'Foto indisponível');
    const rail = element('div', 'tpg__rail');
    rail.setAttribute('role', 'group');
    rail.setAttribute('aria-label', 'Selecionar foto de ' + name);
    const count = element('span', 'tpg__count');
    count.setAttribute('aria-live', 'polite');
    let selected = 0;

    function select(index) {
      selected = index;
      const img = photo(images[index], name + (images.length > 1 ? ' — foto ' + (index + 1) : ''), false);
      // As fotos históricas incluem miniaturas de 129 px. Evita ampliá-las até a largura inteira do desktop.
      img.addEventListener('load', () => {
        img.style.maxWidth = Math.round(img.naturalWidth * 2.25) + 'px';
        img.style.maxHeight = Math.round(img.naturalHeight * 2.25) + 'px';
      }, { once: true });
      img.addEventListener('error', () => img.replaceWith(noPhoto()), { once: true });
      stage.replaceChildren(img);
      if (images.length < 2) return;
      count.textContent = (index + 1) + ' / ' + images.length;
      stage.append(count);
      Array.from(rail.children).forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    }

    if (images.length > 1) {
      images.forEach((src, index) => {
        const button = element('button', 'tpg__thumb');
        button.type = 'button';
        button.setAttribute('aria-label', 'Ver foto ' + (index + 1) + ' de ' + name);
        button.append(photo(src, '', true));
        button.addEventListener('click', () => select(index));
        rail.append(button);
      });
      rail.addEventListener('keydown', event => {
        if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
        event.preventDefault();
        const current = Array.from(rail.children).indexOf(document.activeElement);
        select((current + (event.key === 'ArrowRight' ? 1 : -1) + images.length) % images.length);
        rail.children[selected].focus();
      });
      let start;
      stage.addEventListener('touchstart', event => {
        start = event.touches.length === 1 ? event.touches[0] : null;
      }, { passive: true });
      stage.addEventListener('touchend', event => {
        if (!start || !event.changedTouches.length) return;
        const end = event.changedTouches[0];
        const dx = end.clientX - start.clientX;
        const dy = end.clientY - start.clientY;
        start = null;
        if (Math.abs(dx) < 45 || Math.abs(dx) <= Math.abs(dy)) return;
        select((selected + (dx < 0 ? 1 : -1) + images.length) % images.length);
        const thumb = rail.children[selected];
        rail.scrollLeft += thumb.getBoundingClientRect().left - rail.getBoundingClientRect().left;
      }, { passive: true });
    }
    if (images.length) select(0);
    else stage.append(noPhoto());
    gallery.append(stage);
    if (images.length > 1) gallery.append(rail);
    container.replaceChildren(gallery);
    if (source) addBubble(source, images[0], name);
  }

  window.TorqueProductGallery = { render, close };
})();

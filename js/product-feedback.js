/* Avaliações vinculadas pelo administrador ao código do equipamento publicado. */
(function () {
  'use strict';

  function element(tag, text) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    return node;
  }

  function mediaFor(value, model) {
    if (!value) return null;
    let url;
    try { url = new URL(value); } catch { return null; }
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    let media;
    if (/\.(avif|gif|jpe?g|png|webp)$/i.test(url.pathname)) {
      media = element('img');
      media.alt = 'Foto de ' + model + ' enviada por cliente';
      media.loading = 'lazy';
      media.src = url.href;
    } else if (/\.(mp4|webm|mov)$/i.test(url.pathname)) {
      media = element('video');
      media.controls = true;
      media.playsInline = true;
      media.preload = 'none';
      media.setAttribute('aria-label', 'Vídeo de ' + model + ' enviado por cliente');
      media.src = url.href;
    } else {
      media = element('a', 'Abrir mídia do cliente');
      media.href = url.href;
      media.target = '_blank';
      media.rel = 'noopener noreferrer';
    }
    media.className = 'review-media';
    return media;
  }

  function render(container, product, options = {}) {
    if (!container) return;
    container.replaceChildren();
    const code = String(product.codigo || '').trim().toUpperCase();
    const model = product.nome || code;
    const reviews = (Array.isArray(options.depoimentos) ? options.depoimentos : []).filter(d =>
      code && d && String(d.codigoProduto || '').trim().toUpperCase() === code && typeof d.texto === 'string' && d.texto.trim());
    if (reviews.length) {
      const section = element('section');
      section.className = 'product-reviews';
      section.append(element('h2', 'Avaliações de clientes'));
      const scores = [];
      for (const review of reviews) {
        const card = element('figure');
        card.className = 'depocard';
        const score = Number(review.nota);
        if (Number.isInteger(score) && score >= 1 && score <= 5) {
          scores.push(score);
          card.append(element('p', `Nota ${score} de 5`));
        }
        card.append(element('blockquote', review.texto));
        const media = mediaFor(review.midia, model);
        if (media) card.append(media);
        const byline = [review.nome, review.local].filter(Boolean).join(' · ');
        if (byline) card.append(element('figcaption', byline));
        section.append(card);
      }
      if (scores.length) {
        const mean = scores.reduce((sum, score) => sum + score, 0) / scores.length;
        const formatted = mean.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
        const summary = element('p', `${formatted} de 5 · ${scores.length} ${scores.length === 1 ? 'nota' : 'notas'}`);
        summary.className = 'review-score';
        section.querySelector('h2').after(summary);
      }
      container.append(section);
    }

    const questions = element('section');
    questions.className = 'product-questions';
    questions.append(element('h2', 'Dúvidas sobre a compra'));
    for (const item of Array.isArray(options.faq) ? options.faq : []) {
      if (!item || typeof item.q !== 'string' || !item.q.trim() || typeof item.a !== 'string' || !item.a.trim()) continue;
      const row = element('details');
      row.append(element('summary', item.q), element('p', item.a));
      questions.append(row);
    }
    const phone = String(options.whatsapp || '').replace(/\D/g, '');
    if (phone) {
      const subject = [model, code && code !== model ? `(${code})` : ''].filter(Boolean).join(' ');
      const message = 'Olá, Torque Fitness! Tenho uma dúvida sobre ' + subject + '.';
      const link = element('a', 'Perguntar sobre este equipamento');
      link.className = 'product-question-link';
      link.href = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      questions.append(link);
    }
    if (questions.children.length > 1) container.append(questions);
  }

  window.TorqueProductFeedback = { render };
})();

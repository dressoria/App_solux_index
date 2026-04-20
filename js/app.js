/**
 * ChatFlow — app.js
 * General interactions: nav, scroll animations, counters,
 * pricing toggle, FAQ accordion, chat demo animation.
 */

document.addEventListener('DOMContentLoaded', () => {

  /* ── Mobile nav ─────────────────────────────────────────────── */
  const burger = document.querySelector('.nav-burger');
  const drawer = document.querySelector('.nav-drawer');
  if (burger && drawer) {
    burger.addEventListener('click', () => {
      const open = drawer.classList.toggle('open');
      burger.classList.toggle('open', open);
      burger.setAttribute('aria-expanded', open);
    });
    document.addEventListener('click', e => {
      if (!burger.contains(e.target) && !drawer.contains(e.target)) {
        drawer.classList.remove('open');
        burger.classList.remove('open');
      }
    });
    // Close on link click inside drawer
    drawer.querySelectorAll('a').forEach(a =>
      a.addEventListener('click', () => {
        drawer.classList.remove('open');
        burger.classList.remove('open');
      })
    );
  }

  /* ── Scroll-reveal (Intersection Observer) ──────────────────── */
  const revealObs = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const el  = entry.target;
        const delay = el.dataset.delay || 0;
        setTimeout(() => el.classList.add('visible'), Number(delay));
        revealObs.unobserve(el);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -32px 0px' });

  document.querySelectorAll('[data-reveal]').forEach(el => revealObs.observe(el));

  /* ── Animated counters ──────────────────────────────────────── */
  const countObs = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      const el      = entry.target;
      const target  = parseFloat(el.dataset.count);
      const suffix  = el.dataset.suffix  || '';
      const prefix  = el.dataset.prefix  || '';
      const decimal = String(target).includes('.') ? 1 : 0;
      const duration = 1800;
      let startTime = null;

      const tick = (ts) => {
        if (!startTime) startTime = ts;
        const progress = Math.min((ts - startTime) / duration, 1);
        const eased    = 1 - Math.pow(1 - progress, 3); // ease-out-cubic
        el.textContent = prefix + (eased * target).toFixed(decimal) + suffix;
        if (progress < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      countObs.unobserve(el);
    });
  }, { threshold: 0.5 });

  document.querySelectorAll('[data-count]').forEach(el => countObs.observe(el));

  /* ── FAQ accordion ──────────────────────────────────────────── */
  document.querySelectorAll('.faq-item').forEach(item => {
    const q = item.querySelector('.faq-q');
    const a = item.querySelector('.faq-a');
    if (!q || !a) return;

    a.style.maxHeight  = '0';
    a.style.overflow   = 'hidden';
    a.style.transition = 'max-height 0.4s cubic-bezier(0.2, 0, 0, 1)';

    q.addEventListener('click', () => {
      const isOpen = item.classList.contains('open');
      // Close all
      document.querySelectorAll('.faq-item.open').forEach(other => {
        other.classList.remove('open');
        other.querySelector('.faq-a').style.maxHeight = '0';
      });
      // Open clicked
      if (!isOpen) {
        item.classList.add('open');
        a.style.maxHeight = a.scrollHeight + 'px';
      }
    });
  });

  /* ── Pricing billing toggle ─────────────────────────────────── */
  const toggle     = document.getElementById('billing-toggle');
  const label      = document.getElementById('billing-label');
  const saveBadge  = document.getElementById('billing-save');

  if (toggle) {
    toggle.addEventListener('change', () => {
      const annual = toggle.checked;
      document.querySelectorAll('[data-monthly]').forEach(el => {
        const m = parseFloat(el.dataset.monthly);
        el.textContent = annual ? Math.floor(m * 0.75) : m;
      });
      if (label)     label.textContent = annual ? 'Facturación anual' : 'Facturación mensual';
      if (saveBadge) saveBadge.style.display = annual ? 'inline-flex' : 'none';
    });
  }

  /* ── Chat demo animation ─────────────────────────────────────── */
  const chatDemo = document.querySelector('.chat-demo');
  if (!chatDemo) return;

  // Show elements one by one
  const msgs = chatDemo.querySelectorAll('[data-msg]');
  const typing = chatDemo.querySelector('.typing-indicator');

  msgs.forEach(m => { m.style.opacity = '0'; m.style.transform = 'translateY(6px)'; });
  if (typing) typing.style.opacity = '0';

  function showMsg(index) {
    if (index >= msgs.length) return;
    const el = msgs[index];
    // Show typing before bot messages
    if (el.classList.contains('msg-bot') && typing) {
      typing.style.opacity = '1';
      typing.style.transition = 'opacity 0.3s';
      setTimeout(() => {
        typing.style.opacity = '0';
        setTimeout(() => revealMsg(el, index), 200);
      }, 900);
    } else {
      setTimeout(() => revealMsg(el, index), 0);
    }
  }

  function revealMsg(el, index) {
    el.style.transition = 'opacity 0.4s ease, transform 0.4s ease';
    el.style.opacity = '1';
    el.style.transform = 'translateY(0)';
    setTimeout(() => showMsg(index + 1), 800);
  }

  // Start when chat demo enters viewport
  const chatObs = new IntersectionObserver((entries) => {
    if (entries[0].isIntersecting) {
      setTimeout(() => showMsg(0), 400);
      chatObs.disconnect();
    }
  }, { threshold: 0.3 });
  chatObs.observe(chatDemo);

});

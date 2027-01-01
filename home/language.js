// English / 日本語 for every page. Both languages are in the HTML; <html lang> decides which one shows (see home.css).
// Load this in the <head> without "defer", so the wrong language never flashes.
{
  const KEY = 'bar8am-language';
  const root = document.documentElement;

  let saved;
  try { saved = localStorage.getItem(KEY); } catch { /* storage is blocked */ }
  if (saved !== 'en' && saved !== 'ja') saved = navigator.language.startsWith('ja') ? 'ja' : 'en';
  root.lang = saved;
  root.classList.add('can-switch');

  document.addEventListener('DOMContentLoaded', () => {
    const buttons = document.querySelectorAll('.switch button');

    function speak(language) {
      root.lang = language;
      for (const button of buttons) button.setAttribute('aria-pressed', button.value === language);
      // Picture descriptions and labels for screen readers: English in the attribute, Japanese in data-ja.
      for (const el of document.querySelectorAll('[data-ja]')) {
        const name = el.tagName === 'IMG' ? 'alt' : 'aria-label';
        el.dataset.en ??= el.getAttribute(name);
        el.setAttribute(name, el.dataset[language]);
      }
    }
    speak(root.lang);

    // What is being read now: the drink in the light on the menu, or the last part that starts above the middle.
    const reading = () => document.querySelector('.is-lit')
      ?? [...document.querySelectorAll('section, .drink')].filter((el) => el.getBoundingClientRect().top < window.innerHeight / 2).pop();

    document.querySelector('.switch')?.addEventListener('click', ({ target }) => {
      const language = target.closest('button')?.value;
      if (!language || language === root.lang) return;
      // The two languages have different line lengths, so keep the same place at the same height.
      const place = window.scrollY > 1 ? reading() : null;
      const height = place?.getBoundingClientRect().top;
      const settle = () => {
        if (place) window.scrollBy({ top: place.getBoundingClientRect().top - height, behavior: 'instant' });
        window.dispatchEvent(new Event('resize')); // measure the page again
      };
      speak(language);
      settle();
      // Once more when that language's fonts have arrived, unless the reader has already scrolled on.
      const here = window.scrollY;
      void document.fonts.ready.then(() => { if (Math.abs(window.scrollY - here) < 2) settle(); });
      try { localStorage.setItem(KEY, language); } catch { /* storage is blocked: the switch still works */ }
    });
  });
}

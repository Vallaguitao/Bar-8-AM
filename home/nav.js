// The gold line at the bottom of the screen: it pours toward the next stop as you scroll, and each stop is a link.
import { still, clamp, span, follow, pageTop } from './scroll.js';

export function goldRoute(nav) {
  const fill = nav.querySelector('.route-fill');
  const stops = [...nav.querySelectorAll('a')].map((link, i, all) => ({
    link,
    place: document.querySelector(link.hash),
    dot: (i + 0.5) / all.length, // where its dot sits along the line, 0 to 1
    at: 0, // scroll position where the line reaches the dot
  }));
  let end = 0;
  let here = -1;

  function layout() {
    end = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    for (const stop of stops) {
      // Same landing point the browser uses for the link, including the CSS scroll margin.
      const margin = Number.parseFloat(getComputedStyle(stop.place).scrollMarginTop) || 0;
      stop.at = clamp(pageTop(stop.place) - margin, 0, end);
    }
  }

  function draw(pos) {
    let now = 0;
    // 2px of slack, because browsers round scroll positions.
    stops.forEach((stop, i) => { if (pos >= stop.at - 2) now = i; });
    const from = stops[now];
    const to = stops[now + 1] ?? { at: end, dot: 1 };
    const filled = from.dot + (to.dot - from.dot) * (to.at > from.at ? span(pos, from.at, to.at) : 1);
    fill.style.transform = `scaleX(${filled.toFixed(4)})`;

    if (now === here) return;
    here = now;
    stops.forEach(({ link }, i) => {
      link.classList.toggle('is-reached', i <= now);
      if (i === now) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    // With many stops the line is wider than a phone, so slide it to keep the current stop in the middle.
    if (nav.scrollWidth > nav.clientWidth) {
      const { offsetLeft, offsetWidth } = from.link;
      nav.scrollTo({ left: offsetLeft - (nav.clientWidth - offsetWidth) / 2, behavior: still ? 'instant' : 'smooth' });
    }
  }

  nav.addEventListener('click', (event) => {
    const stop = stops.find(({ link }) => link.contains(event.target));
    if (!stop || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (location.hash !== stop.link.hash) history.pushState(null, '', stop.link.hash);

    const go = (behavior) => stop.place.scrollIntoView({ behavior });
    const far = Math.abs(stop.at - window.scrollY) > window.innerHeight * 1.5;
    if (still) go('instant');
    else if (!far) go('smooth');
    else if (document.startViewTransition) {
      // A soft fade, so a far jump does not rush through the whole story. A second quick tap cancels the first fade.
      document.startViewTransition(() => go('instant')).ready.catch(() => {});
    } else go('instant');

    // Keyboard and screen reader users continue from the new section.
    stop.place.tabIndex = -1;
    stop.place.focus({ preventScroll: true });
  });

  follow(layout, draw);
}

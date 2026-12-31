// B: one drink per screen, with a counter. The snapping itself is plain CSS.
import { start } from '../home/scroll.js';
import { goldRoute } from '../home/nav.js';

const all = [...document.querySelectorAll('.item')];
const seen = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    target.classList.toggle('is-in', isIntersecting);
    if (!isIntersecting) continue;
    // Load the next two photos early, so a swipe never lands on an empty screen.
    const i = all.indexOf(target);
    for (const next of all.slice(i + 1, i + 3)) next.querySelector('img').loading = 'eager';
  }
}, { threshold: 0.45 });

for (const chapter of document.querySelectorAll('.chapter')) {
  const items = chapter.querySelectorAll('.item');
  items.forEach((item, i) => {
    const group = item.parentElement.previousElementSibling;
    const count = document.createElement('p');
    count.className = 'count';
    const name = group.matches('.group') ? group.firstElementChild.textContent : chapter.querySelector('h2').textContent;
    count.textContent = `${name} · ${i + 1} / ${items.length}`;
    item.querySelector('.words').prepend(count);
    seen.observe(item);
  });
}

goldRoute(document.querySelector('.route'));
start();

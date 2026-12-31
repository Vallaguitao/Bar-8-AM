// C: a photo grid. Opening a card grows its photo into a large view.
import { start, still } from '../home/scroll.js';
import { goldRoute } from '../home/nav.js';

const big = document.querySelector('.big');
const bigPhoto = big.querySelector('img');
const bigWords = big.querySelector('.words');

document.documentElement.classList.add('spotted');

// Grow or shrink the photo between the card and the large view, where the browser supports it.
function grow(from, to, change) {
  if (still || !document.startViewTransition) { change(); return; }
  from.style.viewTransitionName = 'photo';
  const fade = document.startViewTransition(() => {
    from.style.viewTransitionName = '';
    change();
    to.style.viewTransitionName = 'photo';
  });
  fade.ready.catch(() => {});
  fade.finished.finally(() => { to.style.viewTransitionName = ''; });
}

let card = null;
for (const item of document.querySelectorAll('.item')) {
  const name = item.querySelector('.name');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'open name';
  button.textContent = name.textContent;
  name.replaceWith(button);
  button.addEventListener('click', () => {
    card = item;
    const photo = item.querySelector('img');
    bigPhoto.src = photo.src;
    big.style.cssText = item.getAttribute('style');
    bigWords.replaceChildren(...[...item.querySelector('.words').children].map((el) => el.cloneNode(true)));
    const heading = document.createElement('h2');
    heading.className = 'called';
    heading.id = 'big-name';
    heading.textContent = button.textContent;
    const japanese = item.querySelector('.ja');
    if (japanese) heading.append(' ', japanese.cloneNode(true));
    bigWords.firstElementChild.replaceWith(heading);
    grow(photo, bigPhoto, () => big.showModal());
  });
}

function close() {
  grow(bigPhoto, card.querySelector('img'), () => big.close());
}
big.querySelector('form').addEventListener('submit', (event) => { event.preventDefault(); close(); });
big.addEventListener('cancel', (event) => { event.preventDefault(); close(); });
big.addEventListener('click', (event) => { if (event.target === big) close(); });

goldRoute(document.querySelector('.route'));
start();

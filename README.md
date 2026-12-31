# Bar 8 AM

The website of Bar 8 AM, a mixology bar near Ōmiya Station in Saitama, Japan. In English and Japanese.

**Live site:** https://vallaguitao.github.io/Bar-8-AM/

## Pages
- `index.html`: a 3D cocktail that pours itself as you scroll, best sellers, opening hours, address and map
- `menu.html`: the full menu
- `about.html`: the owner and the bar
- `404.html`: shown for addresses that do not exist

## Built with
- HTML, CSS and JavaScript. No framework and no build step.
- [Three.js](https://threejs.org) for the 3D drink on the homepage
- [Google Fonts](https://fonts.google.com): Playfair Display, Satisfy, Lora and Noto Sans JP
- GitHub Pages for hosting

## Run it on your computer
The pages use JavaScript modules, so they need a small local server. In the project folder:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Good to know when editing
- Drinks and prices are written in `menu.html`. Opening hours, address and phone number are written in `index.html`.
- Each page has a `Content-Security-Policy` line near the top. The browser refuses anything from outside that is not on that list, so add new services there first.
- The source of every picture is in [`images/SOURCES.md`](images/SOURCES.md).

## Copyright
© 2024 Bar 8 AM. All rights reserved.

This code is public so it can be viewed as part of a portfolio, with the bar owner's permission. Please do not copy or reuse the code, design, logo, texts or pictures.

Work by others keeps its own licence: Three.js ([MIT](home/vendor/three-LICENSE.txt)), the fonts (open licences, shown on Google Fonts) and the photos listed in `images/SOURCES.md`. Brand names and labels belong to their owners.

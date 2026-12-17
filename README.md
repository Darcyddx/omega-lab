# OMEGA Lab · UW–Madison

**O**ptimization for **M**achine learning & **E**fficient **G**eneralizable **A**I

Website for OMEGA Lab, led by [Prof. Jiawei Zhang](https://jwzhang.netlify.app/), Department of Computer Sciences, University of Wisconsin–Madison.

**Live:** https://darcyddx.github.io/omega-lab/

## Design

A clean, light academic layout with UW–Madison red (`#c5050c`) as the single accent color.

- **UW elements:** a red University of Wisconsin–Madison global bar, the Red Hat Display / Red Hat Text typefaces from the UW brand, Badger red throughout, and an "On, Wisconsin!" join section.
- **Logo:** a white Ω in a red rounded square (`assets/img/mark.svg`), also used as the favicon.
- **Hero:** the acronym with its initials in red, over faint loss-landscape contours with dashed descent paths into each minimum.
- **Sections:** Research (three topic cards), Latest News (scrollable timeline), Team (circular portraits), and Join Us. A Selected Publications section (cards with award chips and link pills) and a Collaborators & Visitors group are commented out in `index.html` until their content is ready.
- Responsive down to phone width; honors `prefers-reduced-motion`.

Student entries are placeholders for now.

## Structure

```
index.html             page markup
assets/css/style.css   styles and responsive rules
assets/js/main.js      menu, scroll reveal, hero contours (no dependencies)
assets/img/            logo and photos
```

No build step. Serve locally with:

```bash
python3 -m http.server 4173
```

Deployed with GitHub Pages from the `main` branch.

# Kureti Venkat Nishit's portfolio (GitSkins After Hours)

This folder is a static, self-contained portfolio exported from GitSkins
(https://gitskins.com). It has no build step. Read this file before editing.

## Run it

Serve the folder with any static server and open the printed URL:

```bash
npx serve .
```

(`python3 -m http.server` works too. Opening index.html straight from disk
mostly works, but some browsers block local fetches.)

## What is here

- `index.html`: the whole template: markup, styles and the page script.
- `character-player.js`: mounts the character and makes it react. Do not rewrite it; configure it.
- `poses/`: a sample character as transparent images, one per pose:
  center, left, right, slight-left, slight-right, up, down, up-left, up-right,
  down-left, down-right, blink, wave, think. All share the same framing.
- `gitskins.json`: the data the page renders (GitHub profile, chosen projects, look settings).
  The same data is inlined in index.html as `window.gitskinsProfile` and
  `window.gitskinsCharacterManifest`, so the page works offline.

## How the page works

A dark studio. The cursor is a flashlight (CSS vars --lx/--ly drive the `.dark` overlay). Projects are draggable `.obj` desk objects with `data-say` (speech bubble text) and `data-character` (the pose the character takes while one is hovered). On phones the objects become a swipeable `.tray` row.

The page script calls `GitSkinsCharacter.load()` (reads the inline data), fills
the template from the profile, then `GitSkinsCharacter.mount(element, { poses, faceX, faceY })`.
The character looks toward the pointer on a 5 x 3 grid and leans slightly.
Any element with `data-character="<pose>"` makes the character take that pose
while hovered (or while centred on screen on touch devices). Clicking the character waves.

Look settings live in `gitskins.json` under `profile.gitskins.content.look` (plus `accent`).

## Editing words, projects and the look

Put these in the `content` section of `gitskins.json`, not in index.html:
`headline`, `shortBio`, `longBio`, `role`, `cta`, `skills` (list), `projects`
(list of `{ "repoName", "title", "summary" }`, only repos from the profile), `look`
(`sign` up to 20 characters, `desk`: walnut|white|black, `wall`: cream|sage|sky|blush,
`pet`: cat|dog|plant|none, `frame`: gold|silver|black, `paper`: cream|white|ink) and
`accent` (a #rrggbb colour). The preview (`npx gitskins portfolio dev`) picks them up on reload.

When the owner is happy, `npx gitskins portfolio push` sends the content to their
GitSkins portfolio (the builder and the published page). Code changes to index.html
stay in this folder: deploy the folder yourself (see Deploy) if you change code.

## Rules for edits

1. Keep it working on phones (check at 390px wide) and keep the reduced-motion and
   "Plain view" paths: recruiters and screen-reader users rely on them.
2. Do not change the pose images' framing or remove poses; the gaze grid needs all of them.
   To change the character itself, make a new one at https://gitskins.com/character.
3. Use only facts from `gitskins.json` or that the owner gives you. Never invent
   employers, numbers or achievements.
4. Keep the page fast: no heavy frameworks for small changes; plain HTML, CSS and JS are fine.
5. Keep the "Made with GitSkins" credit unless the owner has GitSkins Pro.

## Deploy

Any static host works: GitHub Pages (push the folder to a repo and enable Pages),
Netlify, Vercel or Cloudflare Pages (drag and drop the folder).

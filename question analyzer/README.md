# Previous Year Question Analyzer

Paste past exam questions and see the five topics that come up most often. It is a static site (HTML, CSS, JavaScript) with no backend and no dependencies. Everything runs in the browser, so nothing you paste is uploaded.

## How it works

1. **Parsing:** each line (or numbered question) becomes one question. Headers such as "Section A" or "2023" are skipped.
2. **Detect automatically:** common words are removed, plurals are merged, and single words plus two-word phrases are counted once per question. Overlapping terms are merged, and the five most frequent become the top topics.
3. **Use my topic list:** you define topics as `Topic name: keyword, keyword`, and each question is matched against them. Presets for C programming, data structures and DBMS are included, and you can edit them.

Matching keywords are highlighted inside each question.

## Run locally

Open `index.html` in a browser. No install or build step is needed.

## Publish on GitHub Pages

```bash
cd pyq-analyzer
git init
git add .
git commit -m "Add Previous Year Question Analyzer"
git branch -M main
git remote add origin https://github.com/<your-username>/<repo-name>.git
git push -u origin main
```

Then on GitHub: **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)` → Save.** After a minute the site is live at `https://<your-username>.github.io/<repo-name>/`.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page structure |
| `style.css` | Styling (light and dark mode) |
| `script.js` | Question parsing, topic detection, and page logic |

## Add your own subject

In `script.js`, add an entry to `PRESETS` and a matching `<option>` in `index.html`.

## Limits and ideas

- Automatic detection finds repeated wording, not meaning. Two phrasings of the same idea count separately, so a topic list gives sharper results.
- Ideas to extend: total marks per topic, CSV export, PDF upload, and more subject presets.

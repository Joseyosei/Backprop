# Deploy Backprop to Vercel

Everything is in `dist/`. It is a static site: one HTML file, one logo, no build step.

## Option 1, drag and drop (30 seconds, no tooling)
1. Go to vercel.com/new
2. Drag the whole `dist` folder onto the page
3. Done. Vercel gives you a live URL.

## Option 2, CLI
```bash
npm i -g vercel
cd dist
vercel --prod
```

## Add the domain
In the Vercel project: Settings -> Domains -> Add.
Point `backprop.school` there, or buy it inside Vercel so DNS is automatic.

## Updating the course list

Edit `courses.json` directly and follow `MAINTENANCE.md`. The old `build_data.py` and
`extend_data.py` scripts depend on external files and are historical imports, not the current rebuild.

```bash
python3 verify.py
python3 build_site.py
```

Commit the data, template and rebuilt `dist/index.html` together. The repository root serves the
fetch-based template; `dist/` is self-contained. FDE stages live in `courses.json` under `tracks.fde.stages`.

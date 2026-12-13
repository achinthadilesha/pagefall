# Pagefall website

The website for the Pagefall Chrome extension, at <https://achinthadilesha.github.io/pagefall/>.
Built with Astro and Tailwind CSS. The extension's source code is kept in a separate private repository.

```sh
npm install
npm run dev      # http://localhost:4321/pagefall/
npm run build    # writes dist/
```

- Page text: `src/data/site.ts`
- Legal wording: `src/legal/`
- Colours and fonts: `src/styles/theme.css`

Pushing to `main` publishes the site. The extension and the Chrome Web Store listing link to
`privacy.html` and `terms.html`, so keep those file names.

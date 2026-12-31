# facaccimo

A browser-based editor for [cubari.moe](https://cubari.moe) source repositories stored as JSON files on GitHub.

facaccimo clones the selected repository directly in your browser, lets you edit its series and chapters, and commits the changes back to GitHub. There is no application server and no database: the built app is static files, while a small local CORS proxy forwards the requests that browsers cannot make directly to GitHub and external services.

## Features

- **Guided GitHub setup** — enter your username and Personal Access Token, choose an existing repository or create one, and optionally save the login details for later visits.
- **Series manager** — search series by title or file name, see chapter and volume counts, create and delete series, and copy the generated cubari.moe URL for any series.
- **Series editor** — edit the title, artist, author, description, and cover URL.
  - Import metadata from [MangaBaka](https://mangabaka.org).
  - Fetch a cover or chapter list from MangaDex. Existing chapters are not overwritten by a MangaDex chapter import.
- **Chapter table** — sort chapters, select multiple rows, edit volumes in bulk, delete selected chapters, create one chapter, or batch-create a numeric range.
- **Import titles** — paste a numbered title list and update existing chapters in bulk:

  ```text
  Chapter 27: Mash Burnedead and High-Tier Speed Magic
  - Chapter 28: Mash Burnedead and the Broken Mask
  ```

  The `chapter` prefix is case-insensitive and the leading bullet is optional. Only chapters that already exist are renamed; missing numbers and malformed lines are reported instead of aborting the import. If a number appears more than once, the last title wins.

- **Chapter editor** — edit the title, volume, last-updated date, group name, pages, and proxy mode. Import page lists from Google Drive, Reddit posts/galleries, or Imgur albums. Supported chapter URLs can be converted automatically into cubari `/proxy/api/...` URLs in proxy mode.
- **Safe saving and discarding** — changes stay local until you save. Discard confirmation is shown only for unsaved changes, rejected pushes caused by newer remote changes can be force-pushed after confirmation, and malformed series files are reported rather than silently replaced.
- **Optional Discord notifications** — optionally provide a Discord webhook URL during setup to receive summary and diff notifications when a series is saved or deleted.
- **Repository discovery** — facaccimo can offer to add the `cubari-source` topic to the connected repository.

## Requirements

- [Node.js](https://nodejs.org/) 18 or newer, with npm
- Python 3 if you use the bundled `./start.sh` launcher
- A GitHub account
- A GitHub Personal Access Token with the `repo` and `user:email` scopes — create one [here](https://github.com/settings/tokens/new?scopes=repo,user:email&description=facaccimo)
- The bundled CORS proxy running on port `3000`, reachable from the browser

## Quick start

Install dependencies:

```bash
npm install
```

Then start the CORS proxy and the production preview together:

```bash
./start.sh
```

Open <http://localhost:8080>.

Other launcher modes:

```bash
./start.sh dev          # hot-reload development server with the CORS proxy
./start.sh build        # create dist/ and exit
APP_PORT=8090 ./start.sh # preview on a different port
```

> `./start.sh` builds the production bundle automatically the first time if `dist/index.html` does not exist. Run `./start.sh build` again after source changes to refresh an existing preview build.

On Windows, or if you prefer npm scripts, start the proxy and app in separate terminals:

```bash
npm run proxy
npm run serve
```

Then open <http://localhost:8080>. On systems where Node 17 or newer reports an OpenSSL/webpack compatibility error, set `NODE_OPTIONS=--openssl-legacy-provider` before running the npm scripts; `./start.sh` handles this automatically.

### First-run setup

1. Complete the onboarding wizard with your GitHub username and Personal Access Token.
2. Optionally enter a Discord webhook URL. Leave it blank to disable notifications.
3. Select an existing source repository, or create a new one from the wizard.
4. Choose whether to save your username, token, email, repository, and webhook URL in browser `localStorage` for future visits.
5. Choose a series to edit, or create a new series JSON file.
6. Press **Save** in the series editor to commit and push your changes to GitHub.

## CORS proxy

GitHub's git endpoints and several manga/image services do not provide the CORS headers a browser requires. facaccimo therefore sends those requests through a small proxy.

The bundled launcher starts it automatically:

```bash
./start.sh
```

You can also start it by itself:

```bash
npm run proxy
```

By default, the app expects the proxy at `http://localhost:3000`. The upstream allowlist is shared between the browser client and local proxy in [`allowed-hosts.json`](allowed-hosts.json).

The local proxy can be configured with environment variables:

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | Local proxy port |
| `ALLOWED_HOSTS` | Value from `allowed-hosts.json` | Comma-separated upstream host allowlist |
| `UPSTREAM_TIMEOUT_MS` | `30000` | Upstream request timeout in milliseconds |
| `MAX_BODY_BYTES` | `10485760` | Maximum proxied request-body size in bytes |

The bundled proxy is intended for local/self-hosted use. When deploying the static app elsewhere, remember that `dist/` does not include a proxy: one still has to be reachable from the browser that opens facaccimo. The out-of-the-box configuration expects it at `http://localhost:3000`; using a proxy at another origin requires code/configuration changes, including the browser `Content-Security-Policy` in [`public/index.html`](public/index.html).

## Repository and data format

facaccimo treats each JSON file in the repository root as one series. A typical file looks like this:

```json
{
  "title": "Example Series",
  "description": "Series description",
  "artist": "Artist name",
  "author": "Author name",
  "cover": "https://example.com/cover.jpg",
  "chapters": {
    "27": {
      "title": "Chapter title",
      "volume": "3",
      "last_updated": "1700000000",
      "groups": {
        "Scan Group": [
          "https://example.com/page-001.jpg",
          "https://example.com/page-002.jpg"
        ]
      }
    }
  }
}
```

Notes:

- Chapter keys are strings and are preserved as entered, so keys such as `27.5` are supported.
- `last_updated` is stored as Unix epoch seconds in a string.
- In `groups`, a direct page list is an array of image URLs. For proxied chapters, the group value is a proxy URL string and the chapter editor handles converting supported source URLs into that format.
- Series files should use the `.json` extension. facaccimo also detects extensionless files that parse as series and can offer to rename them.

## Building and deploying

```bash
npm run build
# or
./start.sh build
```

The production output is written to `dist/`. Because Vue CLI is configured with `publicPath: './'`, the directory can be served from a static host or a subdirectory with relative asset paths.

Serving `dist/` alone is not enough to use the editor unless the configured CORS proxy is also reachable from the user's browser. Serve the app over HTTP(S), not directly from the filesystem.

## Development

| Command | Description |
| --- | --- |
| `./start.sh` | Build if needed, then serve the production bundle with the CORS proxy |
| `./start.sh dev` | Run the Vue CLI development server with the CORS proxy |
| `./start.sh build` | Build `dist/` only |
| `npm run serve` | Start the Vue CLI development server without automatically starting the proxy |
| `npm run proxy` | Start only `dev-cors-proxy.js` |
| `npm run build` | Create a production build |
| `npm run lint` | Run ESLint |
| `npm test` | Run the Jest unit test suite |
| `npm run test:watch` | Run Jest in watch mode |

Unit tests live under [`tests/unit/`](tests/unit/) and cover the models, integrations, pages, and UI helpers.

## Project structure

```text
public/index.html          HTML shell and content security policy
src/
  App.vue                  Page routing, repository loading, save/delete flows
  main.js                  Vue bootstrap and global UI helpers
  ui.js                    Prompt, confirmation, link, and toast helpers
  theme.css                Theme, layout, and shared component styles
  CorsProxy.js             Browser-side CORS proxy client and host validation
  GitHubUtils.js           In-browser clone, commit, push, topics, and URLs
  DiscordWebhook.js        Discord summary/diff embed builders and sender
  GDrive.js                Google Drive page-list imports
  Reddit.js                Reddit post/gallery imports
  Imgur.js                 Imgur album imports
  model/
    Series.js              Series JSON model
    Chapter.js             Chapter JSON model
    Groups.js              Page-group and proxy-group helpers
    Proxy.js               Supported external chapter-page proxy conversions
    MangaBaka.js           MangaBaka search and metadata helpers
    MangaDex.js            MangaDex cover and chapter-list helpers
  pages/
    HomePage.vue           First-run wizard and saved-login loading
    SeriesManager.vue      Series search/list
    ChapterManager.vue     Series editor and chapter table
    ChapterEditor.vue      Single-chapter editor
  components/
    RepoList.vue           Repository picker used by the wizard
dev-cors-proxy.js          Local CORS proxy server
allowed-hosts.json         Shared proxy upstream allowlist
start.sh                   Launcher for the proxy and app
vue.config.js              Vue CLI and webpack configuration
tests/unit/                Jest unit tests
CHANGELOGS.md            One-line-per-change project history
```

## Security and limitations

- **Token storage is opt-in.** If you choose to save credentials during setup, the token and related settings are stored in plain text in `localStorage`. Use a narrowly scoped token on a trusted device and revoke it when it is no longer needed.
- **The repository is processed in the browser.** The clone and parsed series are held in memory for the session, so very large repositories can use significant RAM.
- **A CORS proxy is required.** This is a consequence of the deliberately client-side design rather than an optional deployment component.
- **Edits are not published until Save.** Chapter and series changes remain local until the save flow commits and pushes them to GitHub.

## Changelog

Changes are recorded in [`CHANGELOGS.md`](CHANGELOGS.md), newest first. Contributors should also read [`AGENTS.md`](AGENTS.md) for project conventions and the mandatory changelog process.

## Technology

- Vue 3 with the Options API
- naive-ui
- Vue CLI 5 and webpack 5
- isomorphic-git with LightningFS for in-browser repository cloning
- github-api for GitHub REST operations
- Jest and Vue Test Utils for unit tests

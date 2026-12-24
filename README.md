# @leesei/ptcg-set-downloader

Download Pokemon TCG card images and catalog metadata for a set from the official Asian Pokemon card website.

Get the set URL from [卡牌 | 訓練家網站](https://asia.pokemon-card.com/tw/card-search/).

The CLI fetches the set's catalog pages from
`https://asia.pokemon-card.com/tw/card-search/list/?expansionCodes=<expansionCode>`,
downloads every card image sequentially, and writes `download-index.json` (card URLs) and `download-report.json` (download results).

## Limitations

Note: the search page may still have cards missing. Cross reference this and manually download if needed:
[Pokémon TCG sets (Japanese TCG) – TCG Collector](https://www.tcgcollector.com/sets/jp?cardCountMode=anyCardVariant&releaseDateOrder=newToOld&displayAs=images#other).

## Installation

Install globally from npm:

```sh
npm install -g @leesei/ptcg-set-downloader
```

Or run it without installing:

```sh
npx @leesei/ptcg-set-downloader M5 -o ./m5
```

## Usage

```text
ptcg-set-downloader <expansionCode|catalogUrl> -o <output_folder> [-t <timeoutMs>] [--index-only]
```

| Argument / Option       | Description                                                                                                                    |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `<expansionCode>`       | Set expansion code, e.g. `M5`, or a catalog URL such as `https://asia.pokemon-card.com/tw/card-search/list/?expansionCodes=M5` |
| `-o, --output <folder>` | Output folder for images, `download-index.json`, and `download-report.json` (created if needed)                                |
| `-t, --timeout <ms>`    | Delay between image downloads in milliseconds (default: `500`)                                                                 |
| `--index-only`          | Fetch catalog pages and write `download-index.json` only; skip image downloads and `download-report.json`                      |

### Example

```sh
ptcg-set-downloader M5 -o ./cards/m5 -t 500
```

To refresh `download-index.json` without downloading images:

```sh
ptcg-set-downloader M5 -o ./cards/m5 --index-only
```

The command:

1. Reads the catalog summary to find the total card count and number of pages.
2. Fetches all catalog pages and extracts each card's details URL and image URL.
3. Downloads images sequentially while showing progress and the current filename.
4. Writes `download-index.json` and `download-report.json` into the output folder.

### `download-index.json`

```json
{
  "version": 1,
  "url": "https://asia.pokemon-card.com/tw/card-search/list/?expansionCodes=M5",
  "createdAt": "2026-12-20T12:00:00.000Z",
  "cards": [
    {
      "detailsUrl": "https://asia.pokemon-card.com/tw/card-search/detail/19145/",
      "imageUrl": "https://asia.pokemon-card.com/tw/card-img/tw00019145.png"
    }
  ]
}
```

### `download-report.json`

```json
{
  "version": 1,
  "createdAt": "2026-12-20T12:00:00.000Z",
  "total": 118,
  "downloaded": 118,
  "errors": []
}
```

If any image or catalog page fails, the error is included in `download-report.json`'s `errors` and the command reports it at the end.

### Cover Image

Download the cover image from [卡牌 | 訓練家網站](https://asia.pokemon-card.com/tw/card-search/).
Save the processed image as `_cover.webp` in the output folder, following the naming convention.

```sh
magick _cover.png -resize 1000x -fuzz 20% -trim +repage _cover.webp
imgmini -f webp _cover.webp
```

## Development

Requires [Bun](https://bun.sh/) for building and typechecking.

```sh
bun install
bun run typecheck
bun run build
```

The source entry point is `ptcg-set-downloader.ts`. The publishable CLI is built to
`dist/ptcg-set-downloader.js` and runs on Node.js. `npm pack` and `npm publish` build it automatically via
the `prepack` script.

You can also run the TypeScript source directly with Bun:

```sh
bun ptcg-set-downloader.ts M5 -o ./cards/m5 -t 500
```

## License

MIT

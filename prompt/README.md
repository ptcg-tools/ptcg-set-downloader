## Card search

[卡牌 | 訓練家網站](https://asia.pokemon-card.com/tw/card-search/) card search do include secrets

For secret rares, replace set code
[卡牌搜尋結果 | 訓練家網站](https://asia.pokemon-card.com/tw/card-search/list/?expansionCodes=M5)

- Get the URL for the first card (e.g. 001/081 for M5 at page 1)
  https://asia.pokemon-card.com/tw/card-search/detail/19145/
  The card's image URL is:
  https://asia.pokemon-card.com/tw/card-img/tw00019145.png
- Get the URL for the last card (e.g. 181/81 for M5 at page 6)
  https://asia.pokemon-card.com/tw/card-search/detail/19283/
  The card's image URL is:
  https://asia.pokemon-card.com/tw/card-img/tw00019283.png

Note: the search page may still have cards missing
Cross reference this and manually download if needed
[Pokémon TCG sets (Japanese TCG) – TCG Collector](https://www.tcgcollector.com/sets/jp?cardCountMode=anyCardVariant&releaseDateOrder=newToOld&displayAs=images#other)

## Products page

[最新資訊 | 訓練家網站](https://asia.pokemon-card.com/tw/info/#product) product page's card list don't contain secrets
replace set code
[擴充包「深淵之瞳」｜寶可夢集換式卡牌遊戲官方主頁「訓練家網站」in 台灣](https://asia.pokemon-card.com/tw/archive/special/card/m5/)

```js
// reference, usually works
Array.from(document.querySelectorAll("#modalCardList .ani-zoom img")).map(
  (e) => e.src,
);
// clean up and use `wget -i list.txt` to download all cards
```

---

# Prompt

- Given an URL which is page 1 of a catalog of cards in a set, e.g.
  https://asia.pokemon-card.com/tw/card-search/list/?expansionCodes=M5
  the param `pageNo=1` is implied
- Just download the HTML of catalog pages and analyze, no need to use browse or visit other links
- This portion shows the number of cards in the sets and pagination info
  ```html
  <div class="resultSummary">
    <p class="resultNumber">118</p>
    <p class="resultUnit">個</p>
    <p class="resultPageNumber">第 1 頁</p>
    <p class="resultTotalPages">/ 共 6 頁</p>
  </div>
  ```
- For this example the URL of the last page is:
  https://asia.pokemon-card.com/tw/card-search/list/?pageNo=6&expansionCodes=M5
  by reference to `.resultTotalPages`
- For each page the cards are inside `<ul class="list">`
- Each card is inside `<li class="card">`
- The card's image URL is in `data-original` attribute of the `<img>` tag

Write a program that:

- Usage: `ptcg-set-downloader.ts <expansionCode> -o <outputFolder>`
- Download the images into the folder, create the folder if needed
- Download images sequentially and with little timeout (say 500ms), add an option `-t <timeout>`
- Use builtin `parseArgs` and `cheerio` for HTML parsing
- Create a progress bar with `cli-progress`
- also show and update current download file name in the same line
- Give a report of total files (`.resultSummary .resultNumber`), downloaded files and any errors
- Write a `index.json` in the output folder, here are some sample fields

  ```json
  {
    "url": "https://asia.pokemon-card.com/tw/card-search/list/?expansionCodes=M5",
    "createdAt": "2026-12-20T12:00Z",
    "cards": [
      {
        "detailsUrl": "https://asia.pokemon-card.com/tw/card-search/detail/19145/",
        "imageUrl": "https://asia.pokemon-card.com/tw/card-img/tw00019145.png"
      }
    ]
  }
  ```

- Write a `report.json` in the output folder, here are some sample fields

  ```json
  {
    "createdAt": "2026-12-20T12:00Z",
    "total": 78,
    "downloaded": 78,
    "renamed": true,
    "errors": []
  }
  ```

#!/usr/bin/env bun
import * as cheerio from "cheerio";
import { Presets, SingleBar } from "cli-progress";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import {
  DOWNLOAD_INDEX_FILE,
  DOWNLOAD_INDEX_SCHEMA_VERSION,
  DOWNLOAD_REPORT_FILE,
  DOWNLOAD_REPORT_SCHEMA_VERSION,
  type CardEntry,
  type DownloadIndex,
  type DownloadReport,
  type ReportError,
} from "@leesei/ptcg-set-common";

const ORIGIN = "https://asia.pokemon-card.com";
const LIST_PATH = "/tw/card-search/list/";

const sleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function parseCards(html: string, pageUrl: string): CardEntry[] {
  const $ = cheerio.load(html);
  const cards: CardEntry[] = [];

  $("ul.list li.card").each((_, el) => {
    const $card = $(el);
    const detailsHref = $card.find("a").first().attr("href");
    const imageSrc = $card.find("img").first().attr("data-original");
    if (!detailsHref || !imageSrc) return;

    cards.push({
      detailsUrl: new URL(detailsHref, pageUrl).href,
      imageUrl: new URL(imageSrc, pageUrl).href,
    });
  });

  return cards;
}

async function fetchText(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${res.statusText} for ${url}`);
  }
  return await res.text();
}

function usage(): never {
  console.error(
    "Usage: ptcg-set-downloader.ts <expansionCode|catalogUrl> -o <outputFolder> [-t <timeoutMs>] [--index-only]",
  );
  process.exit(1);
}

async function main() {
  let parsed;
  try {
    parsed = parseArgs({
      args: process.argv.slice(2),
      options: {
        output: { type: "string", short: "o" },
        timeout: { type: "string", short: "t" },
        "index-only": { type: "boolean" },
      },
      allowPositionals: true,
    });
  } catch (err) {
    console.error(errorMessage(err));
    usage();
  }

  const input = parsed.positionals[0];
  const outputFolder = parsed.values.output;
  if (!input || !outputFolder) usage();

  const timeoutMs =
    parsed.values.timeout === undefined ? 500 : Number(parsed.values.timeout);
  if (!Number.isFinite(timeoutMs) || timeoutMs < 0) {
    console.error(`Invalid timeout: ${parsed.values.timeout}`);
    usage();
  }

  let baseUrl: string;
  let pageUrl: (pageNo: number) => string;

  if (/^https?:\/\//i.test(input)) {
    const catalogUrl = new URL(input);
    if (!catalogUrl.searchParams.get("expansionCodes")) {
      throw new Error(`Catalog URL is missing the expansionCodes parameter: ${input}`);
    }
    catalogUrl.searchParams.delete("pageNo");
    baseUrl = catalogUrl.href;
    pageUrl = (pageNo) => {
      const url = new URL(baseUrl);
      if (pageNo > 1) url.searchParams.set("pageNo", String(pageNo));
      return url.href;
    };
  } else {
    const encodedCode = encodeURIComponent(input);
    baseUrl = `${ORIGIN}${LIST_PATH}?expansionCodes=${encodedCode}`;
    pageUrl = (pageNo) =>
      pageNo === 1
        ? baseUrl
        : `${ORIGIN}${LIST_PATH}?pageNo=${pageNo}&expansionCodes=${encodedCode}`;
  }

  const errors: ReportError[] = [];
  let cards: CardEntry[] = [];
  let totalFiles = 0;

  const firstHtml = await fetchText(baseUrl);
  const $first = cheerio.load(firstHtml);

  const totalFilesText = $first(".resultSummary .resultNumber")
    .first()
    .text()
    .trim();
  totalFiles = Number.parseInt(totalFilesText, 10);
  if (!Number.isFinite(totalFiles)) {
    throw new Error(
      `Could not parse card count from .resultNumber (got "${totalFilesText}")`,
    );
  }
  if (totalFiles === 0) {
    throw new Error(`No cards found for "${input}" (${baseUrl}); check the expansion code`);
  }

  const totalPagesText = $first(".resultSummary .resultTotalPages")
    .first()
    .text();
  const totalPagesMatch = totalPagesText.match(/\d+/);
  const totalPages = totalPagesMatch
    ? Number.parseInt(totalPagesMatch[0], 10)
    : 1;

  cards.push(...parseCards(firstHtml, baseUrl));

  for (let pageNo = 2; pageNo <= totalPages; pageNo++) {
    const url = pageUrl(pageNo);
    try {
      const html = await fetchText(url);
      cards.push(...parseCards(html, url));
    } catch (err) {
      errors.push({ url, error: errorMessage(err) });
    }
  }

  await mkdir(outputFolder, { recursive: true });

  if (parsed.values["index-only"]) {
    const index: DownloadIndex = {
      version: DOWNLOAD_INDEX_SCHEMA_VERSION,
      url: baseUrl,
      createdAt: new Date().toISOString(),
      cards,
    };
    await writeFile(
      path.join(outputFolder, DOWNLOAD_INDEX_FILE),
      JSON.stringify(index, null, 2) + "\n",
    );

    console.log(`Wrote ${DOWNLOAD_INDEX_FILE} with ${cards.length} cards`);
    if (errors.length > 0) {
      console.error(`Errors (${errors.length}):`);
      for (const err of errors) {
        console.error(`  - ${err.url}: ${err.error}`);
      }
    }
    return;
  }

  const bar = new SingleBar(
    {
      format: "{bar} {value}/{total} | {percentage}% | {filename}",
      hideCursor: true,
    },
    Presets.shades_classic,
  );

  const downloaded: string[] = [];
  bar.start(cards.length, 0, { filename: "" });

  for (let i = 0; i < cards.length; i++) {
    const card = cards[i]!;
    const filename =
      path.basename(new URL(card.imageUrl).pathname) || `card-${i + 1}.png`;
    const filePath = path.join(outputFolder, filename);

    bar.update(i, { filename });

    try {
      const res = await fetch(card.imageUrl);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} ${res.statusText}`);
      }
      const bytes = new Uint8Array(await res.arrayBuffer());
      await writeFile(filePath, bytes);
      downloaded.push(filename);
    } catch (err) {
      errors.push({ url: card.imageUrl, error: errorMessage(err) });
    }

    bar.update(i + 1, { filename });

    if (timeoutMs > 0 && i < cards.length - 1) {
      await sleep(timeoutMs);
    }
  }

  bar.stop();
  console.log();

  const createdAt = new Date().toISOString();

  const index: DownloadIndex = {
    version: DOWNLOAD_INDEX_SCHEMA_VERSION,
    url: baseUrl,
    createdAt,
    cards,
  };

  const report: DownloadReport = {
    version: DOWNLOAD_REPORT_SCHEMA_VERSION,
    createdAt,
    total: totalFiles,
    downloaded: downloaded.length,
    errors,
  };

  await writeFile(
    path.join(outputFolder, DOWNLOAD_INDEX_FILE),
    JSON.stringify(index, null, 2) + "\n",
  );

  await writeFile(
    path.join(outputFolder, DOWNLOAD_REPORT_FILE),
    JSON.stringify(report, null, 2) + "\n",
  );

  console.log(`Total files: ${report.total}`);
  console.log(`Downloaded: ${report.downloaded}`);
  if (errors.length > 0) {
    console.log(`Errors (${errors.length}):`);
    for (const err of errors) {
      console.log(`  - ${err.url}: ${err.error}`);
    }
  } else {
    console.log("Errors: none");
  }
}

main().catch((err) => {
  console.error(errorMessage(err));
  process.exit(1);
});

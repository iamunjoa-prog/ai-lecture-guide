/**
 * 앱 아이콘 PNG 생성.
 *   npm run icons
 * src/app/icon.svg(기호)를 sharp(next가 이미 쓰는 의존성)로 래스터화한다.
 *  - src/app/apple-icon.png            180x180 (모서리는 OS가 깎으므로 꽉 찬 사각형)
 *  - public/icons/icon-192.png · icon-512.png  매니페스트용 (둥근 모서리 그대로)
 */
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const symbol = readFileSync(path.join(root, "src", "app", "icon.svg"), "utf8");
// 애플 아이콘: 둥근 모서리를 없애 꽉 찬 사각형으로
const square = symbol.replace(' rx="16"', "");

const targets = [
  { svg: square, size: 180, out: path.join(root, "src", "app", "apple-icon.png") },
  { svg: symbol, size: 192, out: path.join(root, "public", "icons", "icon-192.png") },
  { svg: symbol, size: 512, out: path.join(root, "public", "icons", "icon-512.png") },
];

async function main() {
  for (const t of targets) {
    mkdirSync(path.dirname(t.out), { recursive: true });
    await sharp(Buffer.from(t.svg), { density: Math.ceil((72 * t.size) / 64) * 2 })
      .resize(t.size, t.size)
      .png()
      .toFile(t.out);
    console.log(`wrote ${path.relative(root, t.out)} (${t.size}x${t.size})`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

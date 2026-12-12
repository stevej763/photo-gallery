import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { aspectRatio, packRows, rowWidthFraction, type PackOptions, type Sized } from "./justify.ts";

const landscape = { width: 3000, height: 2000 }; // 1.5
const portrait = { width: 2000, height: 3000 }; // 0.667
const square = { width: 1000, height: 1000 };

const desktop: PackOptions = { containerWidth: 1360, targetHeight: 320, gap: 12 };
const phone: PackOptions = { containerWidth: 358, targetHeight: 200, gap: 8, maxPerRow: 2 };

/** Width the row's photos take at its height, plus gaps. */
function rowWidth(items: Sized[], height: number, gap: number) {
  return items.reduce((sum, item) => sum + aspectRatio(item) * height, 0) + gap * (items.length - 1);
}

function mixed(count: number): Sized[] {
  const shapes = [landscape, portrait, square, { width: 1600, height: 900 }, { width: 3, height: 4 }];
  return Array.from({ length: count }, (_, index) => ({ ...shapes[(index * 7) % shapes.length] }));
}

describe("packRows", () => {
  it("returns no rows for no photos", () => {
    assert.deepEqual(packRows([], desktop), []);
  });

  it("keeps every photo, in order", () => {
    const photos = mixed(40).map((photo, index) => ({ ...photo, index }));
    const rows = packRows(photos, desktop);
    assert.deepEqual(rows.flatMap((row) => row.items.map((photo) => photo.index)), photos.map((photo) => photo.index));
  });

  it("fills the container width exactly with every complete row", () => {
    for (const row of packRows(mixed(40), desktop).filter((row) => row.complete)) {
      assert.ok(Math.abs(rowWidth(row.items, row.height, desktop.gap) - desktop.containerWidth) < 0.001);
    }
  });

  it("lands complete rows near the target height", () => {
    const rows = packRows(mixed(40), desktop);
    for (const row of rows.filter((row) => row.complete)) {
      assert.ok(row.height > 200 && row.height < 480, `row height ${row.height}`);
    }
  });

  it("picks the row count closest to the target", () => {
    // Four landscapes at 1360px: 3 per row is 298px tall (22 off), 4 would be 224px (96 off).
    const rows = packRows([landscape, landscape, landscape, landscape, landscape, landscape], desktop);
    assert.equal(rows[0].items.length, 3);
    assert.ok(Math.abs(rows[0].height - (1360 - 24) / 4.5) < 0.001);
  });

  it("draws a short last row at the target height, not stretched", () => {
    const rows = packRows([landscape, landscape, landscape, landscape], desktop);
    const last = rows[rows.length - 1];
    assert.equal(last.items.length, 1);
    assert.equal(last.complete, false);
    assert.equal(last.height, desktop.targetHeight);
    assert.ok(Math.abs(rowWidthFraction(last, desktop) - (1.5 * 320) / 1360) < 0.001);
  });

  it("puts one landscape per row on phones", () => {
    const rows = packRows([landscape, landscape, landscape], phone);
    assert.deepEqual(rows.map((row) => row.items.length), [1, 1, 1]);
    for (const row of rows) assert.ok(row.height > 160 && row.height < 240, `row height ${row.height}`);
  });

  it("pairs portraits on phones and never exceeds two per row", () => {
    const rows = packRows([portrait, portrait, portrait, portrait, square, portrait], phone);
    assert.ok(rows.every((row) => row.items.length <= 2));
    assert.equal(rows[0].items.length, 2);
    assert.equal(rows[0].complete, true);
  });

  it("matches the mixed phone row in the mockup", () => {
    // 3:2 next to 2:3 at 358px wide: 161px tall.
    const [row] = packRows([landscape, portrait], phone);
    assert.equal(row.items.length, 2);
    assert.ok(Math.abs(row.height - 350 / (1.5 + 2 / 3)) < 0.001);
  });

  it("treats a photo with no size as square", () => {
    assert.equal(aspectRatio({ width: 0, height: 0 }), 1);
    const rows = packRows([{ width: 0, height: 0 }], desktop);
    assert.equal(rows[0].items.length, 1);
  });
});

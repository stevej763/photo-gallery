/**
 * Justified rows: splits photos into rows that fill the container width, keeping every photo's aspect
 * ratio so all photos in a row share one height. Rendered with each photo as a flex item whose flex-grow
 * is its aspect ratio, so the rows stay correct as the container stretches between the widths we pack for.
 */

export type Sized = { width: number; height: number };

export type PackOptions = {
  /** Content width in px the rows are packed for. */
  containerWidth: number;
  /** The row height to aim for, in px. */
  targetHeight: number;
  /** Space between photos, in px. */
  gap: number;
  /** At most this many photos per row (phones use 2). */
  maxPerRow?: number;
};

export type PackedRow<T> = {
  items: T[];
  /** The row's height at containerWidth. */
  height: number;
  /**
   * False only for a last row that is too short to fill the width at the target height. It should be drawn
   * at the target height, not stretched: see rowWidthFraction.
   */
  complete: boolean;
};

export function aspectRatio(item: Sized): number {
  return item.width > 0 && item.height > 0 ? item.width / item.height : 1;
}

/**
 * Greedy packing: keep adding photos to a row while it is taller than the target, then take whichever of
 * "with the last photo" or "without it" lands closer to the target height.
 */
export function packRows<T extends Sized>(items: readonly T[], options: PackOptions): PackedRow<T>[] {
  const { containerWidth, targetHeight, gap } = options;
  const maxPerRow = Math.max(1, options.maxPerRow ?? Number.POSITIVE_INFINITY);
  const rows: PackedRow<T>[] = [];
  let start = 0;

  while (start < items.length) {
    const limit = Math.min(items.length - start, maxPerRow);
    let aspectSum = 0;
    let count = 0;
    let height = Number.POSITIVE_INFINITY;
    let complete = false;

    while (count < limit) {
      const nextSum = aspectSum + aspectRatio(items[start + count]);
      const nextHeight = (containerWidth - gap * count) / nextSum;
      if (nextHeight <= targetHeight) {
        if (count === 0 || Math.abs(nextHeight - targetHeight) <= Math.abs(height - targetHeight)) {
          aspectSum = nextSum;
          count++;
          height = nextHeight;
        }
        complete = true;
        break;
      }
      aspectSum = nextSum;
      count++;
      height = nextHeight;
    }

    if (!complete && count === maxPerRow) {
      // A full row of tall photos: stretch it to the width even though it ends up above the target.
      complete = true;
    }
    if (!complete) {
      // The last photos don't fill a row: keep them at the target height instead of blowing them up.
      height = targetHeight;
    }

    rows.push({ items: items.slice(start, start + count), height, complete });
    start += count;
  }

  return rows;
}

/** The share of the container a row takes: 1 for complete rows, less for a short last row. */
export function rowWidthFraction<T extends Sized>(row: PackedRow<T>, options: PackOptions): number {
  if (row.complete) return 1;
  const aspectSum = row.items.reduce((sum, item) => sum + aspectRatio(item), 0);
  const width = aspectSum * row.height + options.gap * (row.items.length - 1);
  return Math.min(1, width / options.containerWidth);
}

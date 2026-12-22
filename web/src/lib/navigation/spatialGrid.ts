/**
 * Uniform grid over axis-aligned boxes, for "what is near this point" queries on tens of thousands of road segments.
 * Items are plain numbers (indices into the caller's arrays).
 */
export class SpatialGrid {
  private readonly cellSize: number;
  private readonly cells = new Map<number, number[]>();

  constructor(cellSize: number) {
    this.cellSize = cellSize;
  }

  /** Cell keys pack (column, row) into one number; maps are far smaller than 2^20 cells per side. */
  private key(col: number, row: number) {
    return (col + 0x80000) * 0x100000 + (row + 0x80000);
  }

  insert(item: number, minX: number, minY: number, maxX: number, maxY: number) {
    const c0 = Math.floor(minX / this.cellSize);
    const c1 = Math.floor(maxX / this.cellSize);
    const r0 = Math.floor(minY / this.cellSize);
    const r1 = Math.floor(maxY / this.cellSize);
    for (let c = c0; c <= c1; c++) {
      for (let r = r0; r <= r1; r++) {
        const k = this.key(c, r);
        const cell = this.cells.get(k);
        if (cell) cell.push(item);
        else this.cells.set(k, [item]);
      }
    }
  }

  /** Every item whose box touches the square of `radius` around (x, y), each once (unsorted, may include misses). */
  query(x: number, y: number, radius: number): number[] {
    const c0 = Math.floor((x - radius) / this.cellSize);
    const c1 = Math.floor((x + radius) / this.cellSize);
    const r0 = Math.floor((y - radius) / this.cellSize);
    const r1 = Math.floor((y + radius) / this.cellSize);
    const seen = new Set<number>();
    for (let c = c0; c <= c1; c++) {
      for (let r = r0; r <= r1; r++) {
        const cell = this.cells.get(this.key(c, r));
        if (cell) for (const item of cell) seen.add(item);
      }
    }
    return [...seen];
  }
}

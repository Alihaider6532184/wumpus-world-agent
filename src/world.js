/**
 * WumpusWorld — The Environment
 * Manages the grid, hazard placement, and percept generation.
 */
export class WumpusWorld {
  /**
   * @param {number} rows
   * @param {number} cols
   * @param {number} numPits
   */
  constructor(rows, cols, numPits) {
    this.rows = rows;
    this.cols = cols;
    this.numPits = numPits;

    // Grid data: each cell has { pit, wumpus, gold, breeze, stench }
    this.grid = [];
    this.wumpusPos = null;
    this.goldPos = null;
    this.agentStart = { row: 0, col: 0 };

    this._initialize();
  }

  _initialize() {
    // Create empty grid
    this.grid = Array.from({ length: this.rows }, () =>
      Array.from({ length: this.cols }, () => ({
        pit: false,
        wumpus: false,
        gold: false,
        breeze: false,
        stench: false,
      }))
    );

    // Collect all cells except the starting cell (0,0) and its neighbors
    const forbidden = new Set();
    forbidden.add(this._key(0, 0));
    for (const [nr, nc] of this._neighbors(0, 0)) {
      forbidden.add(this._key(nr, nc));
    }

    const available = [];
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (!forbidden.has(this._key(r, c))) {
          available.push({ row: r, col: c });
        }
      }
    }

    // Shuffle available cells
    this._shuffle(available);

    // Place pits
    const actualPits = Math.min(this.numPits, available.length - 2); // Reserve space for wumpus + gold
    for (let i = 0; i < actualPits; i++) {
      const pos = available[i];
      this.grid[pos.row][pos.col].pit = true;
    }

    // Place Wumpus
    const wumpusIdx = actualPits;
    if (wumpusIdx < available.length) {
      const pos = available[wumpusIdx];
      this.grid[pos.row][pos.col].wumpus = true;
      this.wumpusPos = { row: pos.row, col: pos.col };
    }

    // Place Gold (at a random non-hazard cell, can be same as wumpus for difficulty)
    const goldIdx = actualPits + 1;
    if (goldIdx < available.length) {
      const pos = available[goldIdx];
      this.grid[pos.row][pos.col].gold = true;
      this.goldPos = { row: pos.row, col: pos.col };
    }

    // Generate percepts
    this._generatePercepts();
  }

  _generatePercepts() {
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const neighbors = this._neighbors(r, c);
        // Breeze if adjacent to a pit
        this.grid[r][c].breeze = neighbors.some(([nr, nc]) => this.grid[nr][nc].pit);
        // Stench if adjacent to wumpus
        this.grid[r][c].stench = neighbors.some(([nr, nc]) => this.grid[nr][nc].wumpus);
      }
    }
  }

  /**
   * Get percepts at a given cell (what the agent perceives when visiting)
   */
  getPercepts(row, col) {
    const cell = this.grid[row][col];
    const percepts = [];
    if (cell.pit) percepts.push('PIT');
    if (cell.wumpus) percepts.push('WUMPUS');
    if (cell.breeze) percepts.push('BREEZE');
    if (cell.stench) percepts.push('STENCH');
    if (cell.gold) percepts.push('GOLD');
    if (percepts.length === 0) percepts.push('NONE');
    return percepts;
  }

  /**
   * Check if a cell is deadly
   */
  isDeath(row, col) {
    return this.grid[row][col].pit || this.grid[row][col].wumpus;
  }

  /**
   * Check if cell is valid
   */
  isValid(row, col) {
    return row >= 0 && row < this.rows && col >= 0 && col < this.cols;
  }

  /**
   * Get valid neighbors of a cell
   */
  _neighbors(row, col) {
    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    return dirs
      .map(([dr, dc]) => [row + dr, col + dc])
      .filter(([r, c]) => this.isValid(r, c));
  }

  getNeighbors(row, col) {
    return this._neighbors(row, col);
  }

  _key(row, col) {
    return `${row},${col}`;
  }

  _shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
  }
}

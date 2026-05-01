/**
 * Agent — The Knowledge-Based Pathfinding Agent
 * 
 * The agent navigates the Wumpus World using:
 * 1. Percept collection at each visited cell
 * 2. Knowledge Base updates (TELL)
 * 3. Resolution Refutation safety checks (ASK) before moving
 * 4. Frontier-based exploration of inferred safe cells
 */

import { KnowledgeBase } from './knowledgeBase.js';

export class Agent {
  /**
   * @param {import('./world.js').WumpusWorld} world
   */
  constructor(world) {
    this.world = world;
    this.kb = new KnowledgeBase();

    // Agent state
    this.row = 0;
    this.col = 0;
    this.alive = true;
    this.hasGold = false;
    this.finished = false;
    this.stepCount = 0;

    // Exploration tracking
    this.visited = new Set();         // Cells the agent has been to
    this.safe = new Set();            // Cells proven safe
    this.frontier = [];               // Queue of safe unvisited cells to explore
    this.confirmedPits = new Set();   // Cells confirmed as pits
    this.confirmedWumpus = new Set(); // Cells confirmed as wumpus
    this.unknown = new Set();         // Cells with uncertain status

    // Initialize all cells as unknown
    for (let r = 0; r < world.rows; r++) {
      for (let c = 0; c < world.cols; c++) {
        this.unknown.add(this._key(r, c));
      }
    }

    // The starting cell (0,0) is known safe
    this._markSafe(0, 0);
    this.kb.tellSafe(0, 0);

    // Event log for UI
    this.eventLog = [];
  }

  /**
   * Perform one step of the agent's exploration.
   * Returns an event object describing what happened.
   */
  step() {
    if (this.finished || !this.alive) {
      return { type: 'done', message: this.alive ? 'Exploration complete!' : 'Agent is dead!' };
    }

    this.stepCount++;

    // 1. Visit current cell — perceive
    const event = this._visitCurrentCell();

    // If agent died, return immediately
    if (!this.alive) {
      return event;
    }

    // 2. Try to find next move
    const nextMove = this._chooseNextMove();

    if (nextMove) {
      this.row = nextMove.row;
      this.col = nextMove.col;
      event.nextMove = nextMove;
      event.message += ` → Moving to (${nextMove.row},${nextMove.col})`;
    } else {
      this.finished = true;
      event.message += ' → No more safe cells to explore. Done!';
    }

    return event;
  }

  /**
   * Visit the current cell, collect percepts, update KB
   */
  _visitCurrentCell() {
    const r = this.row;
    const c = this.col;
    const key = this._key(r, c);

    // Mark as visited
    this.visited.add(key);
    this.safe.add(key);
    this.unknown.delete(key);

    // Remove from frontier if present
    this.frontier = this.frontier.filter(f => this._key(f.row, f.col) !== key);

    // Get percepts from the environment
    const percepts = this.world.getPercepts(r, c);

    // Check for death
    if (percepts.includes('PIT') || percepts.includes('WUMPUS')) {
      this.alive = false;
      return {
        type: 'death',
        cell: { row: r, col: c },
        percepts,
        message: `Agent died at (${r},${c})! Encountered ${percepts.includes('PIT') ? 'a PIT' : 'the WUMPUS'}!`,
        kbUpdates: []
      };
    }

    // Check for gold
    if (percepts.includes('GOLD')) {
      this.hasGold = true;
    }

    // TELL the KB about percepts
    const kbUpdates = [];
    const neighbors = this.world.getNeighbors(r, c);

    // Tell breeze/no-breeze rules
    if (percepts.includes('BREEZE')) {
      this.kb.tellBreeze(r, c);
      this.kb.tellBreezeRule(r, c, neighbors);
      kbUpdates.push(`TELL: Breeze at (${r},${c})`);
    } else {
      this.kb.tellNoBreeze(r, c);
      this.kb.tellBreezeRule(r, c, neighbors);
      // No breeze means no adjacent pits — tell KB each neighbor has no pit
      kbUpdates.push(`TELL: No breeze at (${r},${c})`);
    }

    // Tell stench/no-stench rules
    if (percepts.includes('STENCH')) {
      this.kb.tellStench(r, c);
      this.kb.tellStenchRule(r, c, neighbors);
      kbUpdates.push(`TELL: Stench at (${r},${c})`);
    } else {
      this.kb.tellNoStench(r, c);
      this.kb.tellStenchRule(r, c, neighbors);
      kbUpdates.push(`TELL: No stench at (${r},${c})`);
    }

    // Tell KB this cell is safe (since we survived)
    this.kb.tellSafe(r, c);

    // 3. ASK the KB about each unvisited neighbor
    for (const [nr, nc] of neighbors) {
      const nKey = this._key(nr, nc);
      if (!this.visited.has(nKey) && !this.safe.has(nKey)) {
        const result = this.kb.ask(nr, nc);
        kbUpdates.push(`ASK: Is (${nr},${nc}) safe? → ${result.safe ? '✅ SAFE' : '❓ UNKNOWN'} (${result.steps} inference steps)`);

        if (result.safe) {
          this._markSafe(nr, nc);
        } else {
          // Check if we can prove it's dangerous
          const pitDanger = this.kb.askDanger(nr, nc, 'pit');
          const wumpusDanger = this.kb.askDanger(nr, nc, 'wumpus');

          if (pitDanger) {
            this.confirmedPits.add(nKey);
            this.unknown.delete(nKey);
            kbUpdates.push(`  ⚠️ Confirmed PIT at (${nr},${nc})`);
          }
          if (wumpusDanger) {
            this.confirmedWumpus.add(nKey);
            this.unknown.delete(nKey);
            kbUpdates.push(`  ⚠️ Confirmed WUMPUS at (${nr},${nc})`);
          }
        }
      }
    }

    // Also re-check any unknown cells that we've gathered more info about
    this._recheckUnknowns();

    return {
      type: 'visit',
      cell: { row: r, col: c },
      percepts,
      kbUpdates,
      message: `Visited (${r},${c}): [${percepts.join(', ')}]`
    };
  }

  /**
   * Re-examine unknown cells to see if new KB info makes them provably safe or dangerous
   */
  _recheckUnknowns() {
    const toRecheck = [];
    // Only recheck cells adjacent to visited cells
    for (const key of this.unknown) {
      const [r, c] = key.split(',').map(Number);
      const neighbors = this.world.getNeighbors(r, c);
      const hasVisitedNeighbor = neighbors.some(([nr, nc]) => this.visited.has(this._key(nr, nc)));
      if (hasVisitedNeighbor) {
        toRecheck.push({ row: r, col: c, key });
      }
    }

    for (const { row, col, key } of toRecheck) {
      const result = this.kb.ask(row, col);
      if (result.safe) {
        this._markSafe(row, col);
      } else {
        const pitDanger = this.kb.askDanger(row, col, 'pit');
        const wumpusDanger = this.kb.askDanger(row, col, 'wumpus');
        if (pitDanger) {
          this.confirmedPits.add(key);
          this.unknown.delete(key);
        }
        if (wumpusDanger) {
          this.confirmedWumpus.add(key);
          this.unknown.delete(key);
        }
      }
    }
  }

  /**
   * Choose the next cell to move to.
   * Priority: frontier cells (BFS-like exploration of safe cells)
   */
  _chooseNextMove() {
    // Remove already-visited cells from frontier
    this.frontier = this.frontier.filter(f => !this.visited.has(this._key(f.row, f.col)));

    if (this.frontier.length === 0) {
      return null;
    }

    // Pick the frontier cell closest to current position (Manhattan distance)
    this.frontier.sort((a, b) => {
      const da = Math.abs(a.row - this.row) + Math.abs(a.col - this.col);
      const db = Math.abs(b.row - this.row) + Math.abs(b.col - this.col);
      return da - db;
    });

    return this.frontier.shift();
  }

  /**
   * Mark a cell as safe and add to frontier if unvisited
   */
  _markSafe(row, col) {
    const key = this._key(row, col);
    this.safe.add(key);
    this.unknown.delete(key);

    // Add to frontier if not visited
    if (!this.visited.has(key)) {
      const alreadyInFrontier = this.frontier.some(f => f.row === row && f.col === col);
      if (!alreadyInFrontier) {
        this.frontier.push({ row, col });
      }
    }
  }

  /**
   * Get the current state for visualization
   */
  getState() {
    return {
      agentPos: { row: this.row, col: this.col },
      alive: this.alive,
      finished: this.finished,
      hasGold: this.hasGold,
      visited: this.visited,
      safe: this.safe,
      frontier: this.frontier,
      confirmedPits: this.confirmedPits,
      confirmedWumpus: this.confirmedWumpus,
      unknown: this.unknown,
      stepCount: this.stepCount,
      inferenceSteps: this.kb.inferenceSteps,
      kbClauseCount: this.kb.getClauseCount(),
      safeCellCount: this.safe.size,
      currentPercepts: this.world.getPercepts(this.row, this.col),
      kbLogs: this.kb.logs,
    };
  }

  _key(row, col) {
    return `${row},${col}`;
  }
}

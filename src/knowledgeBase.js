/**
 * KnowledgeBase — Propositional Logic KB with CNF and Resolution Refutation
 * 
 * This module implements:
 * 1. A clause-based Knowledge Base in Conjunctive Normal Form (CNF)
 * 2. TELL operation: adds propositional rules as CNF clauses
 * 3. ASK operation: uses Resolution Refutation to prove/disprove propositions
 * 
 * Propositions:
 *   P_r_c  = "There is a pit at (r,c)"
 *   W_r_c  = "There is a wumpus at (r,c)"
 *   B_r_c  = "There is a breeze at (r,c)"
 *   S_r_c  = "There is a stench at (r,c)"
 * 
 * Negation is represented with a ~ prefix: ~P_r_c = "No pit at (r,c)"
 */

export class KnowledgeBase {
  constructor() {
    // CNF clauses: array of Sets, each Set is a clause (disjunction of literals)
    // A literal is a string like "P_2_3" or "~P_2_3"
    this.clauses = [];
    this.clauseKeySet = new Set(); // For fast duplicate checking
    this.inferenceSteps = 0;
    this.logs = []; // Log of TELL/ASK operations
  }

  /**
   * Negate a literal.
   * "P_2_3" → "~P_2_3"
   * "~P_2_3" → "P_2_3"
   */
  static negate(literal) {
    return literal.startsWith('~') ? literal.substring(1) : `~${literal}`;
  }

  /**
   * Check if a clause is a tautology (contains both L and ~L)
   */
  static isTautology(clause) {
    for (const lit of clause) {
      if (clause.has(KnowledgeBase.negate(lit))) {
        return true;
      }
    }
    return false;
  }

  /**
   * Convert a clause Set to a canonical string for hashing
   */
  static clauseKey(clause) {
    return [...clause].sort().join('|');
  }

  /**
   * TELL the KB new information by adding CNF clauses.
   * @param {Array<Array<string>>} cnfClauses - Array of clauses, each clause is an array of literals
   * @param {string} description - Human readable description for logging
   */
  tell(cnfClauses, description = '') {
    const added = [];
    for (const clauseArr of cnfClauses) {
      const clause = new Set(clauseArr);
      // Skip tautologies
      if (KnowledgeBase.isTautology(clause)) continue;
      // Skip if already known
      const key = KnowledgeBase.clauseKey(clause);
      if (!this.clauseKeySet.has(key)) {
        this.clauseKeySet.add(key);
        this.clauses.push(clause);
        added.push(clauseArr);
      }
    }

    if (description) {
      this.logs.push({
        type: 'tell',
        description,
        clauses: added.map(c => c.join(' ∨ ')),
        timestamp: Date.now()
      });
    }

    return added.length;
  }

  /**
   * TELL the KB about a breeze percept at (r,c) with its neighbors.
   * B_r_c ⇔ P_n1 ∨ P_n2 ∨ ... (for each neighbor ni)
   * 
   * This biconditional converts to CNF as:
   * 1. B_r_c → (P_n1 ∨ P_n2 ∨ ...) becomes: (~B_r_c ∨ P_n1 ∨ P_n2 ∨ ...)
   * 2. (P_n1 ∨ P_n2 ∨ ...) → B_r_c becomes: (~P_ni ∨ B_r_c) for each ni
   */
  tellBreezeRule(row, col, neighbors) {
    const bLit = `B_${row}_${col}`;
    const pitLits = neighbors.map(([r, c]) => `P_${r}_${c}`);
    const cnf = [];

    // B_r_c → (P_n1 ∨ P_n2 ∨ ...)
    // Equiv: ~B_r_c ∨ P_n1 ∨ P_n2 ∨ ...
    cnf.push([KnowledgeBase.negate(bLit), ...pitLits]);

    // Each pit implies breeze: P_ni → B_r_c
    // Equiv: ~P_ni ∨ B_r_c
    for (const pLit of pitLits) {
      cnf.push([KnowledgeBase.negate(pLit), bLit]);
    }

    const desc = `${bLit} ⇔ ${pitLits.join(' ∨ ')}`;
    this.tell(cnf, desc);
  }

  /**
   * TELL the KB about a stench percept at (r,c) with its neighbors.
   * S_r_c ⇔ W_n1 ∨ W_n2 ∨ ...
   */
  tellStenchRule(row, col, neighbors) {
    const sLit = `S_${row}_${col}`;
    const wLits = neighbors.map(([r, c]) => `W_${r}_${c}`);
    const cnf = [];

    // S_r_c → (W_n1 ∨ W_n2 ∨ ...)
    cnf.push([KnowledgeBase.negate(sLit), ...wLits]);

    // W_ni → S_r_c
    for (const wLit of wLits) {
      cnf.push([KnowledgeBase.negate(wLit), sLit]);
    }

    const desc = `${sLit} ⇔ ${wLits.join(' ∨ ')}`;
    this.tell(cnf, desc);
  }

  /**
   * TELL the KB that there is a breeze at (r,c) [percept observed]
   */
  tellBreeze(row, col) {
    const lit = `B_${row}_${col}`;
    this.tell([[lit]], `Percept: Breeze at (${row},${col})`);
  }

  /**
   * TELL the KB that there is NO breeze at (r,c)
   */
  tellNoBreeze(row, col) {
    const lit = `~B_${row}_${col}`;
    this.tell([[lit]], `Percept: No breeze at (${row},${col})`);
  }

  /**
   * TELL the KB that there is a stench at (r,c) [percept observed]
   */
  tellStench(row, col) {
    const lit = `S_${row}_${col}`;
    this.tell([[lit]], `Percept: Stench at (${row},${col})`);
  }

  /**
   * TELL the KB that there is NO stench at (r,c)
   */
  tellNoStench(row, col) {
    const lit = `~S_${row}_${col}`;
    this.tell([[lit]], `Percept: No stench at (${row},${col})`);
  }

  /**
   * TELL the KB that a cell is safe (no pit and no wumpus)
   */
  tellSafe(row, col) {
    this.tell([[`~P_${row}_${col}`]], `Safe: No pit at (${row},${col})`);
    this.tell([[`~W_${row}_${col}`]], `Safe: No wumpus at (${row},${col})`);
  }

  /**
   * ASK the KB if a cell is safe using Resolution Refutation.
   * We try to prove ¬P_r_c (no pit) and ¬W_r_c (no wumpus).
   * 
   * Resolution Refutation: To prove α, we negate α (add ¬α to the KB)
   * and check if we can derive the empty clause (contradiction).
   * If we find a contradiction, α is proven true.
   * 
   * @param {number} row
   * @param {number} col
   * @returns {{ safe: boolean, pitSafe: boolean|null, wumpusSafe: boolean|null, steps: number }}
   */
  ask(row, col) {
    const totalStepsBefore = this.inferenceSteps;

    // Try to prove ¬P_r_c (no pit)
    const pitResult = this._resolveProve(`~P_${row}_${col}`);

    // Try to prove ¬W_r_c (no wumpus)
    const wumpusResult = this._resolveProve(`~W_${row}_${col}`);

    const totalSteps = this.inferenceSteps - totalStepsBefore;

    const pitSafe = pitResult.proven;
    const wumpusSafe = wumpusResult.proven;
    const safe = pitSafe && wumpusSafe;

    this.logs.push({
      type: 'ask',
      description: `ASK: Is (${row},${col}) safe?`,
      result: safe ? 'SAFE' : (pitSafe === null || wumpusSafe === null) ? 'UNKNOWN' : 'UNSAFE',
      pitSafe,
      wumpusSafe,
      steps: totalSteps,
      timestamp: Date.now()
    });

    return { safe, pitSafe, wumpusSafe, steps: totalSteps };
  }

  /**
   * Check if we can prove a literal is true via Resolution Refutation.
   * 
   * Optimized Algorithm:
   * 1. Gather only RELEVANT clauses (those mentioning the target proposition
   *    or propositions connected to it through shared clauses)
   * 2. Add the negation of the literal we want to prove
   * 3. Apply Unit Propagation first (fast path for most deductions)
   * 4. If unit propagation doesn't resolve it, use bounded pairwise resolution
   * 5. If we derive the empty clause → contradiction → the literal is proven true
   * 6. If no new clauses can be derived → cannot prove, return null
   * 
   * @param {string} literal - The literal to prove (e.g., "~P_2_3")
   * @returns {{ proven: boolean|null, steps: number }}
   */
  _resolveProve(literal) {
    // Negate what we want to prove
    const negated = KnowledgeBase.negate(literal);

    // Gather relevant clauses — those containing the target literal/negation,
    // and clauses connected through shared variables (transitive relevance).
    const relevantClauses = this._getRelevantClauses(literal);

    // Build the working set of clauses
    const clauseSet = new Set();
    const allClauses = [];

    for (const clause of relevantClauses) {
      const key = KnowledgeBase.clauseKey(clause);
      if (!clauseSet.has(key)) {
        clauseSet.add(key);
        allClauses.push(new Set(clause)); // Copy
      }
    }

    // Add the negation
    const negClause = new Set([negated]);
    const negKey = KnowledgeBase.clauseKey(negClause);
    if (!clauseSet.has(negKey)) {
      clauseSet.add(negKey);
      allClauses.push(negClause);
    }

    let steps = 0;

    // ──────────────────────────────────────────────────
    // Phase 1: Unit Propagation (fast path)
    // If a unit clause {L} exists, remove ~L from all other clauses.
    // If a clause becomes empty → contradiction → proven!
    // If a clause becomes unit → propagate further.
    // ──────────────────────────────────────────────────
    const unitResult = this._unitPropagation(allClauses, clauseSet);
    steps += unitResult.steps;
    this.inferenceSteps += unitResult.steps;

    if (unitResult.contradiction) {
      return { proven: true, steps };
    }

    // ──────────────────────────────────────────────────
    // Phase 2: Bounded pairwise resolution on remaining clauses
    // ──────────────────────────────────────────────────
    const maxSteps = 3000;
    let foundContradiction = false;

    for (let iteration = 0; iteration < 50 && !foundContradiction; iteration++) {
      const newClauses = [];
      const n = allClauses.length;

      for (let i = 0; i < n && !foundContradiction; i++) {
        for (let j = i + 1; j < n && !foundContradiction; j++) {
          // Only resolve clauses that share a complementary literal
          if (!this._haveComplementary(allClauses[i], allClauses[j])) continue;

          steps++;
          this.inferenceSteps++;

          if (steps > maxSteps) {
            return { proven: null, steps };
          }

          const resolvents = this._resolve(allClauses[i], allClauses[j]);

          for (const resolvent of resolvents) {
            // Empty clause = contradiction = proof found!
            if (resolvent.size === 0) {
              foundContradiction = true;
              break;
            }

            if (KnowledgeBase.isTautology(resolvent)) continue;

            // Skip large clauses (they're unlikely to lead to contradiction)
            if (resolvent.size > 6) continue;

            const key = KnowledgeBase.clauseKey(resolvent);
            if (!clauseSet.has(key)) {
              clauseSet.add(key);
              newClauses.push(resolvent);
            }
          }
        }
      }

      if (foundContradiction) {
        return { proven: true, steps };
      }

      if (newClauses.length === 0) {
        return { proven: null, steps };
      }

      // Add new clauses and run unit propagation again
      allClauses.push(...newClauses);

      const upResult = this._unitPropagation(allClauses, clauseSet);
      steps += upResult.steps;
      this.inferenceSteps += upResult.steps;

      if (upResult.contradiction) {
        return { proven: true, steps };
      }
    }

    return { proven: null, steps };
  }

  /**
   * Unit Propagation: repeatedly resolve unit clauses.
   * A unit clause {L} means L must be true, so:
   *   - Remove any clause containing L (already satisfied)
   *   - Remove ~L from any clause (can't be true)
   *   - If a clause becomes empty → contradiction
   *   - If a clause becomes unit → propagate further
   */
  _unitPropagation(clauses, clauseKeySet) {
    let steps = 0;
    let changed = true;

    while (changed) {
      changed = false;

      // Find all unit clauses
      const units = [];
      for (const clause of clauses) {
        if (clause.size === 1) {
          units.push([...clause][0]);
        }
      }

      for (const unitLit of units) {
        const complement = KnowledgeBase.negate(unitLit);

        for (let i = 0; i < clauses.length; i++) {
          const clause = clauses[i];
          if (clause.size === 0) continue; // already empty (shouldn't happen)

          // If clause contains the complement, remove it
          if (clause.has(complement)) {
            steps++;
            clause.delete(complement);
            changed = true;

            // Check for empty clause
            if (clause.size === 0) {
              return { contradiction: true, steps };
            }
          }
        }
      }
    }

    return { contradiction: false, steps };
  }

  /**
   * Check if two clauses have at least one complementary literal pair
   */
  _haveComplementary(clause1, clause2) {
    for (const lit of clause1) {
      if (clause2.has(KnowledgeBase.negate(lit))) {
        return true;
      }
    }
    return false;
  }

  /**
   * Get clauses relevant to proving a given literal.
   * Uses breadth-first expansion: start with clauses mentioning the target
   * proposition, then expand to clauses sharing variables with those, etc.
   */
  _getRelevantClauses(literal) {
    // Get the base proposition (without ~)
    const baseProp = literal.startsWith('~') ? literal.substring(1) : literal;

    // Build a variable index: for each variable, which clause indices contain it
    const varToClauses = new Map();
    for (let i = 0; i < this.clauses.length; i++) {
      for (const lit of this.clauses[i]) {
        const varName = lit.startsWith('~') ? lit.substring(1) : lit;
        if (!varToClauses.has(varName)) {
          varToClauses.set(varName, []);
        }
        varToClauses.get(varName).push(i);
      }
    }

    // BFS from the target proposition
    const visitedVars = new Set();
    const visitedClauses = new Set();
    const queue = [baseProp];
    visitedVars.add(baseProp);

    // Limit BFS depth to avoid pulling in the entire KB
    let depth = 0;
    const maxDepth = 3;

    while (queue.length > 0 && depth < maxDepth) {
      const nextQueue = [];
      for (const varName of queue) {
        const clauseIndices = varToClauses.get(varName) || [];
        for (const idx of clauseIndices) {
          if (visitedClauses.has(idx)) continue;
          visitedClauses.add(idx);

          // Add all variables from this clause to explore next
          for (const lit of this.clauses[idx]) {
            const v = lit.startsWith('~') ? lit.substring(1) : lit;
            if (!visitedVars.has(v)) {
              visitedVars.add(v);
              nextQueue.push(v);
            }
          }
        }
      }
      queue.length = 0;
      queue.push(...nextQueue);
      depth++;
    }

    // Also include all unit clauses (they're cheap and important)
    for (let i = 0; i < this.clauses.length; i++) {
      if (this.clauses[i].size === 1) {
        visitedClauses.add(i);
      }
    }

    return [...visitedClauses].map(i => this.clauses[i]);
  }

  /**
   * Resolve two clauses. For each complementary pair of literals,
   * produce a resolvent clause.
   * 
   * @param {Set<string>} clause1
   * @param {Set<string>} clause2
   * @returns {Array<Set<string>>} - Array of resolvent clauses
   */
  _resolve(clause1, clause2) {
    const resolvents = [];

    for (const lit of clause1) {
      const complement = KnowledgeBase.negate(lit);
      if (clause2.has(complement)) {
        // Create resolvent: (clause1 - {lit}) ∪ (clause2 - {complement})
        const resolvent = new Set();
        for (const l of clause1) {
          if (l !== lit) resolvent.add(l);
        }
        for (const l of clause2) {
          if (l !== complement) resolvent.add(l);
        }
        resolvents.push(resolvent);
      }
    }

    return resolvents;
  }

  /**
   * Try to prove that a cell definitely has a pit or wumpus (for marking danger)
   */
  askDanger(row, col, type = 'pit') {
    const literal = type === 'pit' ? `P_${row}_${col}` : `W_${row}_${col}`;
    const result = this._resolveProve(literal);
    return result.proven === true;
  }

  /**
   * Get number of clauses in the KB
   */
  getClauseCount() {
    return this.clauses.length;
  }

  /**
   * Get formatted string of a clause for display
   */
  static formatClause(clause) {
    const lits = [...clause].map(lit => {
      if (lit.startsWith('~')) {
        return `¬${lit.substring(1)}`;
      }
      return lit;
    });
    return `(${lits.join(' ∨ ')})`;
  }
}

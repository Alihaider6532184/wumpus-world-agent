/**
 * Renderer — Handles all DOM updates, grid rendering, metrics, and KB log display
 */

export class Renderer {
  constructor() {
    // Cache DOM elements
    this.gridEl = document.getElementById('grid');
    this.gridPlaceholder = document.getElementById('grid-placeholder');
    this.statusBar = document.getElementById('status-bar');
    this.statusText = document.getElementById('status-text');
    this.kbLog = document.getElementById('kb-log');
    this.perceptDisplay = document.getElementById('percept-display');

    // Metric elements
    this.metricSteps = document.querySelector('#metric-steps .metric-value');
    this.metricInferences = document.querySelector('#metric-inferences .metric-value');
    this.metricSafe = document.querySelector('#metric-safe .metric-value');
    this.metricKbSize = document.querySelector('#metric-kb-size .metric-value');
  }

  /**
   * Initialize the grid DOM for a given world
   */
  initGrid(world) {
    this.gridPlaceholder.style.display = 'none';
    this.gridEl.style.display = 'grid';
    this.gridEl.style.gridTemplateColumns = `repeat(${world.cols}, 1fr)`;
    this.gridEl.innerHTML = '';

    for (let r = 0; r < world.rows; r++) {
      for (let c = 0; c < world.cols; c++) {
        const cell = document.createElement('div');
        cell.className = 'cell cell-unknown';
        cell.id = `cell-${r}-${c}`;
        cell.innerHTML = `
          <span class="cell-coord">${r},${c}</span>
          <span class="cell-emoji">❓</span>
          <span class="cell-percept-icons"></span>
        `;
        this.gridEl.appendChild(cell);
      }
    }

    // Clear logs
    this.kbLog.innerHTML = '<p class="empty-log">Knowledge base entries will appear here as the agent explores...</p>';
    this.perceptDisplay.innerHTML = '<p class="empty-percept">Waiting for agent to start...</p>';
    this.setStatus('World generated! Click Step or Auto-Run to begin.', 'success');
  }

  /**
   * Update the entire grid based on agent state
   */
  updateGrid(world, agentState) {
    for (let r = 0; r < world.rows; r++) {
      for (let c = 0; c < world.cols; c++) {
        const key = `${r},${c}`;
        const cellEl = document.getElementById(`cell-${r}-${c}`);
        if (!cellEl) continue;

        const isAgent = agentState.agentPos.row === r && agentState.agentPos.col === c;
        const isVisited = agentState.visited.has(key);
        const isFrontier = agentState.frontier.some(f => f.row === r && f.col === c);
        const isPitConfirmed = agentState.confirmedPits.has(key);
        const isWumpusConfirmed = agentState.confirmedWumpus.has(key);
        const isDanger = isPitConfirmed || isWumpusConfirmed;
        const isSafe = agentState.safe.has(key);

        // Determine cell class
        let cellClass = 'cell ';
        let emoji = '❓';
        let label = '';
        let labelClass = '';
        let perceptIcons = '';

        if (isAgent && !agentState.alive) {
          cellClass += 'cell-dead';
          emoji = '💀';
          label = 'DEAD';
          labelClass = 'cell-label-danger';
        } else if (isAgent) {
          cellClass += 'cell-agent';
          emoji = '🤖';
          label = 'AGENT';
          labelClass = 'cell-label-frontier';
        } else if (isDanger) {
          cellClass += 'cell-danger';
          if (isPitConfirmed) {
            emoji = '🕳️';
            label = 'PIT';
          } else {
            emoji = '👹';
            label = 'WUMPUS';
          }
          labelClass = 'cell-label-danger';
        } else if (isVisited) {
          cellClass += 'cell-visited';
          emoji = '✅';
          label = 'SAFE';
          labelClass = 'cell-label-safe';

          // Show percept icons for visited cells
          const percepts = world.getPercepts(r, c);
          if (percepts.includes('BREEZE')) perceptIcons += '💨';
          if (percepts.includes('STENCH')) perceptIcons += '🦨';
          if (percepts.includes('GOLD')) perceptIcons += '🏆';
        } else if (isFrontier) {
          cellClass += 'cell-frontier';
          emoji = '🔍';
          label = 'FRONTIER';
          labelClass = 'cell-label-frontier';
        } else {
          cellClass += 'cell-unknown';
          emoji = '❓';
        }

        cellEl.className = cellClass;
        cellEl.innerHTML = `
          <span class="cell-coord">${r},${c}</span>
          <span class="cell-emoji">${emoji}</span>
          ${label ? `<span class="cell-label ${labelClass}">${label}</span>` : ''}
          ${perceptIcons ? `<span class="cell-percept-icons">${perceptIcons}</span>` : ''}
        `;
      }
    }
  }

  /**
   * Update metrics dashboard
   */
  updateMetrics(agentState) {
    this._animateValue(this.metricSteps, agentState.stepCount);
    this._animateValue(this.metricInferences, agentState.inferenceSteps);
    this._animateValue(this.metricSafe, agentState.safeCellCount);
    this._animateValue(this.metricKbSize, agentState.kbClauseCount);
  }

  /**
   * Update percepts display
   */
  updatePercepts(percepts) {
    const tags = percepts.map(p => {
      const classes = {
        'BREEZE': 'percept-breeze',
        'STENCH': 'percept-stench',
        'NONE': 'percept-none',
        'PIT': 'percept-death',
        'WUMPUS': 'percept-death',
        'GOLD': 'percept-gold',
      };
      const icons = {
        'BREEZE': '💨',
        'STENCH': '🦨',
        'NONE': '✨',
        'PIT': '🕳️',
        'WUMPUS': '👹',
        'GOLD': '🏆',
      };
      return `<span class="percept-tag ${classes[p] || 'percept-none'}">${icons[p] || ''} ${p}</span>`;
    });

    this.perceptDisplay.innerHTML = `<div class="percept-tags">${tags.join('')}</div>`;
  }

  /**
   * Add an event to the KB log
   */
  addKbLogEntry(event) {
    // Remove empty log message
    const emptyLog = this.kbLog.querySelector('.empty-log');
    if (emptyLog) emptyLog.remove();

    if (event.kbUpdates) {
      for (const update of event.kbUpdates) {
        this._addLogLine(update, this._getLogClass(update));
      }
    }

    if (event.type === 'visit') {
      this._addLogLine(
        `Step ${event.cell.row},${event.cell.col}: [${event.percepts.join(', ')}]`,
        'kb-move'
      );
    }

    if (event.type === 'death') {
      this._addLogLine(event.message, 'kb-result-unsafe');
    }

    // Auto-scroll
    this.kbLog.scrollTop = this.kbLog.scrollHeight;
  }

  /**
   * Add KB detail logs (from the KB's own log system)
   */
  addKbDetailLogs(logs, startIdx) {
    const emptyLog = this.kbLog.querySelector('.empty-log');
    if (emptyLog) emptyLog.remove();

    for (let i = startIdx; i < logs.length; i++) {
      const log = logs[i];
      if (log.type === 'tell') {
        this._addLogLine(`TELL: ${log.description}`, 'kb-tell');
        if (log.clauses.length > 0) {
          for (const clause of log.clauses.slice(0, 3)) {
            this._addLogLine(`  ├─ (${clause})`, 'kb-tell');
          }
          if (log.clauses.length > 3) {
            this._addLogLine(`  └─ ... +${log.clauses.length - 3} more`, 'kb-tell');
          }
        }
      } else if (log.type === 'ask') {
        const resultClass = log.result === 'SAFE' ? 'kb-result-safe' :
          log.result === 'UNSAFE' ? 'kb-result-unsafe' : 'kb-result-unknown';
        this._addLogLine(`${log.description} → ${log.result} (${log.steps} steps)`, resultClass);
      }
    }

    this.kbLog.scrollTop = this.kbLog.scrollHeight;
  }

  _addLogLine(text, className) {
    const entry = document.createElement('div');
    entry.className = `kb-entry ${className}`;
    entry.innerHTML = `<span class="kb-entry-text">${this._highlightLogText(text)}</span>`;
    this.kbLog.appendChild(entry);

    // Keep log manageable
    while (this.kbLog.children.length > 200) {
      this.kbLog.removeChild(this.kbLog.firstChild);
    }
  }

  _highlightLogText(text) {
    // Highlight coordinates, propositions, and results
    return text
      .replace(/\((\d+,\d+)\)/g, '(<span class="kb-highlight">$1</span>)')
      .replace(/(B_\d+_\d+|S_\d+_\d+|P_\d+_\d+|W_\d+_\d+)/g, '<span class="kb-highlight">$1</span>')
      .replace(/(✅ SAFE|SAFE)/g, '<span style="color:var(--accent-emerald)">$1</span>')
      .replace(/(❓ UNKNOWN|UNKNOWN)/g, '<span style="color:var(--accent-amber)">$1</span>')
      .replace(/(⚠️|UNSAFE|PIT|WUMPUS)/g, '<span style="color:var(--accent-red)">$1</span>');
  }

  _getLogClass(text) {
    if (text.includes('TELL')) return 'kb-tell';
    if (text.includes('ASK')) {
      if (text.includes('SAFE')) return 'kb-result-safe';
      if (text.includes('UNKNOWN')) return 'kb-result-unknown';
      return 'kb-ask';
    }
    if (text.includes('⚠️')) return 'kb-result-unsafe';
    return 'kb-move';
  }

  /**
   * Set status bar text and style
   */
  setStatus(text, type = '') {
    this.statusText.textContent = text;
    this.statusBar.className = 'status-bar' + (type ? ` status-${type}` : '');
  }

  /**
   * Animate a numeric value change
   */
  _animateValue(element, newValue) {
    const current = parseInt(element.textContent) || 0;
    if (current !== newValue) {
      element.textContent = newValue;
      element.style.transform = 'scale(1.2)';
      element.style.transition = 'transform 0.2s ease-out';
      setTimeout(() => {
        element.style.transform = 'scale(1)';
      }, 200);
    }
  }

  /**
   * Show the final grid with all hazards revealed
   */
  revealWorld(world, agentState) {
    for (let r = 0; r < world.rows; r++) {
      for (let c = 0; c < world.cols; c++) {
        const cellEl = document.getElementById(`cell-${r}-${c}`);
        if (!cellEl) continue;

        const cell = world.grid[r][c];
        const key = `${r},${c}`;
        const isAgent = agentState.agentPos.row === r && agentState.agentPos.col === c;

        // Add tiny indicator of what was actually there
        let revealIcon = '';
        if (cell.pit) revealIcon = '🕳️';
        if (cell.wumpus) revealIcon = '👹';
        if (cell.gold) revealIcon = '🏆';

        if (revealIcon && !isAgent) {
          const existing = cellEl.querySelector('.cell-percept-icons');
          if (existing) {
            existing.textContent = revealIcon;
          }
        }
      }
    }
  }
}

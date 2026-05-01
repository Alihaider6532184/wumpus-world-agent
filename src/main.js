/**
 * Main Entry Point — Wumpus World Knowledge-Based Pathfinding Agent
 * 
 * Wires together the WumpusWorld environment, Agent, KnowledgeBase, and Renderer.
 * Handles user interactions and the auto-run loop.
 */

import './style.css';
import { WumpusWorld } from './world.js';
import { Agent } from './agent.js';
import { Renderer } from './renderer.js';

class App {
  constructor() {
    this.world = null;
    this.agent = null;
    this.renderer = new Renderer();
    this.autoRunInterval = null;
    this.kbLogIndex = 0; // Track which KB logs have been displayed

    this._bindEvents();
  }

  _bindEvents() {
    document.getElementById('btn-generate').addEventListener('click', () => this.generateWorld());
    document.getElementById('btn-step').addEventListener('click', () => this.stepAgent());
    document.getElementById('btn-auto').addEventListener('click', () => this.startAutoRun());
    document.getElementById('btn-pause').addEventListener('click', () => this.pauseAutoRun());
    document.getElementById('btn-reset').addEventListener('click', () => this.resetAgent());

    // Speed slider
    const speedSlider = document.getElementById('speed-slider');
    const speedLabel = document.getElementById('speed-label');
    speedSlider.addEventListener('input', () => {
      speedLabel.textContent = `${speedSlider.value}ms`;
      // Update interval if auto-running
      if (this.autoRunInterval) {
        this.pauseAutoRun();
        this.startAutoRun();
      }
    });
  }

  generateWorld() {
    // Stop any running auto-run
    this.pauseAutoRun();

    const rows = parseInt(document.getElementById('grid-rows').value) || 5;
    const cols = parseInt(document.getElementById('grid-cols').value) || 5;
    const pits = parseInt(document.getElementById('pit-count').value) || 3;

    // Clamp values
    const clampedRows = Math.max(4, Math.min(12, rows));
    const clampedCols = Math.max(4, Math.min(12, cols));
    const maxPits = Math.floor((clampedRows * clampedCols) / 4);
    const clampedPits = Math.max(1, Math.min(maxPits, pits));

    // Create world and agent
    this.world = new WumpusWorld(clampedRows, clampedCols, clampedPits);
    this.agent = new Agent(this.world);
    this.kbLogIndex = 0;

    // Initialize grid display
    this.renderer.initGrid(this.world);

    // Show initial state
    const state = this.agent.getState();
    this.renderer.updateGrid(this.world, state);
    this.renderer.updateMetrics(state);
    this.renderer.updatePercepts(['NONE']);

    // Enable buttons
    document.getElementById('btn-step').disabled = false;
    document.getElementById('btn-auto').disabled = false;
    document.getElementById('btn-reset').disabled = false;
    document.getElementById('btn-pause').disabled = true;

    this.renderer.setStatus(
      `World generated: ${clampedRows}×${clampedCols} grid with ${clampedPits} pits and 1 Wumpus. Agent at (0,0).`,
      'success'
    );
  }

  stepAgent() {
    if (!this.agent || this.agent.finished || !this.agent.alive) {
      return;
    }

    const prevKbLogCount = this.agent.kb.logs.length;

    // Perform one step
    const event = this.agent.step();

    // Update display
    const state = this.agent.getState();
    this.renderer.updateGrid(this.world, state);
    this.renderer.updateMetrics(state);
    this.renderer.updatePercepts(state.currentPercepts);

    // Add KB logs
    this.renderer.addKbDetailLogs(this.agent.kb.logs, prevKbLogCount);
    this.renderer.addKbLogEntry(event);

    // Update status
    if (!this.agent.alive) {
      this.renderer.setStatus(`💀 ${event.message}`, 'danger');
      this.renderer.revealWorld(this.world, state);
      this._disableControls();
    } else if (this.agent.finished) {
      const explored = state.visited.size;
      const total = this.world.rows * this.world.cols;
      this.renderer.setStatus(
        `✅ Exploration complete! Explored ${explored}/${total} cells in ${state.stepCount} steps with ${state.inferenceSteps} inferences.`,
        'success'
      );
      this.renderer.revealWorld(this.world, state);
      this._disableControls();
    } else {
      this.renderer.setStatus(event.message, 'warning');
    }
  }

  startAutoRun() {
    if (!this.agent || this.agent.finished || !this.agent.alive) return;

    const speed = parseInt(document.getElementById('speed-slider').value) || 600;

    document.getElementById('btn-auto').disabled = true;
    document.getElementById('btn-step').disabled = true;
    document.getElementById('btn-pause').disabled = false;

    this.autoRunInterval = setInterval(() => {
      this.stepAgent();

      if (!this.agent || this.agent.finished || !this.agent.alive) {
        this.pauseAutoRun();
      }
    }, speed);
  }

  pauseAutoRun() {
    if (this.autoRunInterval) {
      clearInterval(this.autoRunInterval);
      this.autoRunInterval = null;
    }

    if (this.agent && this.agent.alive && !this.agent.finished) {
      document.getElementById('btn-auto').disabled = false;
      document.getElementById('btn-step').disabled = false;
    }
    document.getElementById('btn-pause').disabled = true;
  }

  resetAgent() {
    this.pauseAutoRun();

    if (this.world) {
      this.agent = new Agent(this.world);
      this.kbLogIndex = 0;

      this.renderer.initGrid(this.world);

      const state = this.agent.getState();
      this.renderer.updateGrid(this.world, state);
      this.renderer.updateMetrics(state);
      this.renderer.updatePercepts(['NONE']);

      document.getElementById('btn-step').disabled = false;
      document.getElementById('btn-auto').disabled = false;
      document.getElementById('btn-pause').disabled = true;

      this.renderer.setStatus('Agent reset! Same world, fresh start.', 'success');
    }
  }

  _disableControls() {
    this.pauseAutoRun();
    document.getElementById('btn-step').disabled = true;
    document.getElementById('btn-auto').disabled = true;
    document.getElementById('btn-pause').disabled = true;
  }
}

// Initialize the application
document.addEventListener('DOMContentLoaded', () => {
  new App();
});

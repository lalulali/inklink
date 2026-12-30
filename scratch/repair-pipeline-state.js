#!/usr/bin/env node
'use strict';

/**
 * One-off repair for the stuck pipeline-state.json.
 * Keeps a backup, marks never-tracked pre-pipeline phases as skipped,
 * and moves the live product to the iteration phase.
 */

const fs = require('fs');
const path = require('path');

const root = process.cwd();
const statePath = path.join(root, 'artifacts', 'output', 'pipeline-state.json');
const backupPath = path.join(root, 'artifacts', 'output', 'pipeline-state.pre-repair-2026-12-30.json');
const lockPath = path.join(root, '.agents', 'state', 'orchestrator.lock');

const { withLock } = require(path.join(root, '.agents', 'scripts', 'lib', 'lock.js'));
const { writeJsonSync } = require(path.join(root, '.agents', 'scripts', 'lib', 'fs_atomic.js'));

withLock(lockPath, () => {
  const raw = fs.readFileSync(statePath, 'utf8');
  if (!fs.existsSync(backupPath)) {
    fs.writeFileSync(backupPath, raw, 'utf8');
  }
  const state = JSON.parse(raw);

  const skipNote =
    'Not tracked. Product shipped v0.2.6 before the pipeline state worked; ' +
    'this phase was never run or gated through Vespyr. Recorded as skipped, not complete.';

  const skipped = [
    'validation', 'discovery', 'research', 'strategy',
    'architecture', 'planning', 'execution', 'launch',
  ];
  for (const p of skipped) {
    state.phases[p] = state.phases[p] || { status: 'pending', started_at: null, completed_at: null, agents: [] };
    state.phases[p].status = 'skipped';
    state.phases[p].note = skipNote;
  }

  state.current_phase = 'iteration';
  state.phases.iteration = state.phases.iteration || {
    status: 'pending', started_at: null, completed_at: null, agents: [],
  };
  state.phases.iteration.status = 'in-progress';
  state.phases.iteration.started_at = state.phases.iteration.started_at || new Date().toISOString();

  state.history = Array.isArray(state.history) ? state.history : [];
  state.history.push({
    action: 'state-repair',
    from: 'validation',
    to: 'iteration',
    reason:
      'Pipeline was stuck at validation (all phases pending) for a live product on v0.2.6. ' +
      'Marked untracked pre-pipeline phases skipped and set current phase to iteration for the improvement cycle.',
    timestamp: new Date().toISOString(),
  });
  state.last_updated = new Date().toISOString();

  writeJsonSync(statePath, state, 2);
  console.log(JSON.stringify({
    success: true,
    backup: path.relative(root, backupPath),
    current_phase: state.current_phase,
  }));
});

/**
 * Recording AudioContext double for Sub-C EOSS graph-contract tests. Every connect() / disconnect()
 * is logged as an edge so live routing (track -> masterSum -> MasterBusEngine -> masterGain) can be
 * asserted structurally. Builds on the shared OfflineAudioContextStub from eossHarness.js.
 */
import { OfflineAudioContextStub } from './eossHarness.js';

let current = null;

export const recorder = () => current;

export class RecordingCtx extends OfflineAudioContextStub {
  constructor(options) {
    super(options);
    this.edges = [];
    current = this;
    this.destination = this._node({ name: 'destination' });
  }
  _node(extra = {}) {
    const edges = this.edges;
    const node = {
      ...extra,
      connect(to) { edges.push({ from: node, to }); return to; },
      disconnect(to) {
        for (let i = edges.length - 1; i >= 0; i--) {
          if (edges[i].from === node && (to === undefined || edges[i].to === to)) edges.splice(i, 1);
        }
      }
    };
    return node;
  }
}

export const edgesFrom = (node) => current.edges.filter((e) => e.from === node).map((e) => e.to);
export const edgesTo = (node) => current.edges.filter((e) => e.to === node).map((e) => e.from);

/** Breadth-first set of every node reachable from `start` through recorded connect() edges. */
export function reachableFrom(start) {
  const seen = new Set([start]);
  const queue = [start];
  while (queue.length) {
    for (const nxt of edgesFrom(queue.shift())) {
      if (!seen.has(nxt)) { seen.add(nxt); queue.push(nxt); }
    }
  }
  return seen;
}

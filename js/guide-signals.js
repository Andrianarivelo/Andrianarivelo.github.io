/**
 * guide-signals.js - the MODELS behind three scenes of the "field guide" chapter. No drawing here:
 * the pictures are Blender dioramas assembled and animated by js/guide-dioramas.js.
 *
 * WHERE THE NUMBERS COME FROM (nothing is recorded data; every scene says "simulated")
 *   - Dopamine: temporal-difference learning with eligibility traces over a line of time steps
 *     (the account of Schultz, Dayan and Montague, 1997). The firing rate follows the prediction error.
 *   - Serotonin: the model of the interactive summary published by E. Harkin with Harkin et al., 2025:
 *     a value signal (expected future reward, discounted) read by a neuron with strong adaptation.
 *     The five settings of that page are reproduced here unchanged (CONFIG.value.presets).
 *   - Drug: the rule of Redish, 2004: the drug adds to the error a part that learning cannot cancel.
 *
 * WHO USES IT
 *   js/guide-dioramas.js (the scenes), tools/signals_check.mjs (numerical checks, no browser) and
 *   tools/export_signal_models.mjs (the jar levels handed to Blender, so that the rendered jars show
 *   exactly what this file computes).
 *
 * Exposes window.GuideSignals = { models, CONFIG }.
 */
(function () {
  'use strict';

  // --------------------------------------------------------------------------
  // PARAMETERS (safe to change)
  // --------------------------------------------------------------------------
  const CONFIG = {
    rpe: {
      window: [-0.9, 3.3],          // seconds shown, the bell rings at 0
      rewardAt: 2,                  // seconds between the bell and the drop
      step: 0.1,                    // length of one time step of the learner, seconds
      gamma: 0.99,                  // discount per step
      lambda: 0.97,                 // how far back one error teaches (eligibility trace)
      alpha: 0.32,                  // learning rate
      baseline: 6,                  // spikes per second without news
      burst: 40,                    // spikes per second added by an error of +1
      burstLasts: 0.22,             // seconds
      pauseLasts: 0.42,             // seconds of silence for an error of -1
      neurons: 12,                  // simulated neurons that see each trial: one row of the raster each
      bin: 0.1,                     // width of a bar of the histogram, seconds
      pauseBelow: 0.35,             // a bin under this fraction of the resting rate counts as silent
      pauseBins: 3,                 // silent bins in a row that make a pause (fewer may be chance)
      psthTop: 27,                  // spikes per second at the top of the histogram band (taller bars are cut)
      sweep: 2.5,                   // seconds one trial takes on the stage
      sweepFast: 1.25,              // the same during the training of the story
      story: ['surprise', 'surprise', 'pair', 'pair', 'pair', 'pair', 'pair', 'pair', 'pair', 'pair', 'pair', 'pair', 'omit'],
      rest: 0.7,                    // pause between two trials of the story, seconds
      seed: 11,
    },
    value: {
      step: 0.01,                   // seconds (as in the published summary)
      spikesPerUnit: 7,             // spikes per second drawn for a model rate of 1 (illustration only)
      sweep: 3.2,                   // seconds one run takes on the stage
      dwell: 4.2,                   // reading time before the story moves on
      // The settings below are those of the author's page, key for key.
      presets: {
        ramp: { multiplier: 1, interTrialInterval: 30, trialDuration: 5, rewardDuration: 1, discountingTimescale: 2, adaptationStrength: 0.5, adaptationTimescale: 1.5, baselineFiringRate: 0 },
        bell: { multiplier: 1, interTrialInterval: 30, trialDuration: 3, rewardDuration: 1, discountingTimescale: 10, adaptationStrength: 3, adaptationTimescale: 1.5, baselineFiringRate: 0 },
        surprise: { multiplier: 1, interTrialInterval: 30, trialDuration: 0, rewardDuration: 0.5, discountingTimescale: 10, adaptationStrength: 3, adaptationTimescale: 1.5, baselineFiringRate: 0 },
        unpleasantSurprise: { multiplier: -1, interTrialInterval: 30, trialDuration: 0, rewardDuration: 0.5, discountingTimescale: 10, adaptationStrength: 3, adaptationTimescale: 1.5, baselineFiringRate: 1 },
        unpleasantAnnounced: { multiplier: -1, interTrialInterval: 30, trialDuration: 3, rewardDuration: 1, discountingTimescale: 10, adaptationStrength: 3, adaptationTimescale: 1.5, baselineFiringRate: 1 },
      },
      // What each button plays: one or two runs. A first run stays on the stage as a pale ghost to compare with.
      scenes: {
        ramp: [{ preset: 'ramp' }],
        bell: [{ preset: 'bell' }],
        omit: [{ preset: 'bell', ghost: true }, { preset: 'bell', omitted: true }],     // the same trial without its drop (a prediction of the model)
        surprise: [{ preset: 'bell', ghost: true, rewardDuration: 0.5 }, { preset: 'surprise' }],
        unpleasant: [{ preset: 'unpleasantAnnounced' }],
      },
      order: ['ramp', 'bell', 'omit', 'surprise', 'unpleasant'],
      seed: 5,
    },
    hijack: {
      alpha: 0.3,                   // learning rate of both jars
      worth: 1,                     // what the reward is worth (the dashed line on the jars)
      surge: 0.28,                  // the part of the error that the drug adds and learning cannot cancel
      rounds: 16,                   // rounds played
      every: 0.75,                  // seconds between two rounds
      shown: 8,                     // errors kept under each jar
    },
  };


  // --------------------------------------------------------------------------
  // 1. THE MODELS (no page needed)
  // --------------------------------------------------------------------------
  /** A small repeatable random generator (mulberry32): the same seed draws the same spikes. */
  function randomFrom(seed) {
    let state = seed >>> 0;
    return () => {
      state = (state + 0x6D2B79F5) >>> 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /**
   * Temporal-difference learner. After the bell, time is a line of steps; each step carries one weight,
   * the reward expected from there on. Before the bell nothing is expected (the bell cannot be foreseen).
   */
  function createLearner() {
    const steps = Math.round(CONFIG.rpe.rewardAt / CONFIG.rpe.step);
    return { weights: new Float64Array(steps), trials: 0 };
  }

  /**
   * Play one trial and learn from it.
   * @param {{weights: Float64Array, trials: number}} learner
   * @param {{bell: boolean, drop: boolean}} trial
   * @returns {{errors: {t: number, d: number}[], expects: {t: number, v: number}[], atBell: number, atDrop: number}}
   *   errors: prediction error at each moment (seconds from the bell); expects: the expectation over time.
   */
  function learnTrial(learner, trial) {
    const R = CONFIG.rpe;
    const w = learner.weights;
    const n = w.length;
    const errors = [];
    const expects = [{ t: R.window[0], v: 0 }];
    const reward = trial.drop ? 1 : 0;
    let atBell = 0;
    let atDrop = reward;
    if (!trial.bell) {                                   // nothing announced it: the whole reward is an error
      errors.push({ t: R.rewardAt, d: reward });
      expects.push({ t: R.window[1], v: 0 });
      return { errors, expects, atBell, atDrop };
    }
    atBell = R.gamma * w[0];                             // the bell itself: expectation jumps from nothing to w[0]
    errors.push({ t: 0, d: atBell });
    expects.push({ t: 0, v: 0 });
    const trace = new Float64Array(n);                   // which past steps are still "eligible" to learn
    for (let i = 0; i < n; i += 1) {
      expects.push({ t: i * R.step, v: w[i] }, { t: (i + 1) * R.step, v: w[i] });
      for (let k = 0; k < n; k += 1) trace[k] *= R.gamma * R.lambda;
      trace[i] += 1;
      const last = i === n - 1;
      const error = (last ? reward : 0) + (last ? 0 : R.gamma * w[i + 1]) - w[i];
      if (last) atDrop = error; else errors.push({ t: (i + 1) * R.step, d: error });
      for (let k = 0; k < n; k += 1) w[k] += R.alpha * error * trace[k];
    }
    errors.push({ t: R.rewardAt, d: atDrop });
    expects.push({ t: R.rewardAt, v: 0 }, { t: R.window[1], v: 0 });
    learner.trials += 1;
    return { errors, expects, atBell, atDrop };
  }

  /** Spike times of the simulated dopamine neuron for one trial: baseline, bursts for positive errors, pauses for negative ones. */
  function dopamineSpikes(errors, random) {
    const R = CONFIG.rpe;
    const dt = 0.005;
    const spikes = [];
    for (let t = R.window[0]; t < R.window[1]; t += dt) {
      let rate = R.baseline;
      let silence = 0;
      for (const { t: at, d } of errors) {
        const since = t - at - 0.06;                     // the neuron answers a little after the event
        if (d > 0 && since >= 0 && since < R.burstLasts) rate += R.burst * d * Math.sin(Math.PI * since / R.burstLasts);
        if (d < 0 && since >= 0 && since < R.pauseLasts) silence = Math.max(silence, Math.min(1, -d * 1.4));
      }
      if (random() < rate * (1 - silence) * dt) spikes.push(t);
    }
    return spikes;
  }

  /**
   * Peri-stimulus time histogram of several spike trains: mean firing rate (spikes per second) in each bin.
   * @param {number[][]} trains  spike times of each train, seconds
   * @param {number[]} span      [first second, last second]
   * @param {number} bin         width of a bin, seconds
   * @returns {number[]} one rate per bin
   */
  function psth(trains, span, bin) {
    const count = new Array(Math.round((span[1] - span[0]) / bin)).fill(0);
    trains.forEach((train) => train.forEach((t) => {
      const index = Math.floor((t - span[0]) / bin);
      if (index >= 0 && index < count.length) count[index] += 1;
    }));
    return count.map((n) => n / (trains.length * bin));
  }

  /** Value just before the cue: what an unpredictable future trial is worth on average (author's formula). */
  function restingValue(interTrialInterval, trialDuration, timescale) {
    return (timescale / (interTrialInterval + timescale)) * Math.exp(-trialDuration / timescale);
  }

  /**
   * Value and firing rate of the serotonin model for one trial, on a time axis whose zero is the start of the reward.
   * Value: 1 at the start of the reward, discounted exponentially before it, falling back while the reward is consumed.
   * Neuron: rate = gain x value - strength x adaptation, never below zero; adaptation follows the rate slowly.
   * @param {object} p        a preset of CONFIG.value.presets; with `omitted: true` the reward is left out: from its
   *                          time on, the value is back at its resting level
   * @param {number} from     first second shown (negative: before the reward)
   * @param {number} to       last second shown
   * @returns {{time: number[], value: number[], rate: number[], cueAt: number|null, rewardEnds: number}}
   */
  function serotoninTrial(p, from, to) {
    const dt = CONFIG.value.step;
    const rest = restingValue(p.interTrialInterval, p.trialDuration, p.discountingTimescale);
    const fall = (1 - rest) / (1 - Math.exp(-p.rewardDuration / p.discountingTimescale));
    const time = [];
    const value = [];
    const rate = [];
    const gain = 1 + p.adaptationStrength;
    let adaptation = 0;
    for (let i = 0; from + i * dt <= to + 1e-9; i += 1) {
      const t = from + i * dt;
      let v = rest;                                                              // before the cue and after the reward
      if (t >= -p.trialDuration && t <= 0) v = Math.exp(t / p.discountingTimescale);                      // waiting
      else if (t > 0 && p.omitted) v = rest;                                     // the reward does not come: nothing is expected any more
      else if (t > 0 && t <= p.rewardDuration) v = fall * (1 - Math.exp((t - p.rewardDuration) / p.discountingTimescale)) + rest;
      const drive = v * p.multiplier + p.baselineFiringRate;
      let r;
      if (i === 0) { r = Math.max(0, drive); adaptation = drive; }               // start at rest, fully adapted
      else {
        r = Math.max(0, gain * drive - p.adaptationStrength * adaptation);
        adaptation += dt * (r - adaptation) / p.adaptationTimescale;
      }
      time.push(t); value.push(drive); rate.push(r);
    }
    return { time, value, rate, cueAt: p.trialDuration > 0 ? -p.trialDuration : null, rewardEnds: p.rewardDuration };
  }

  /**
   * Two learners side by side, round after round (Redish, 2004, reduced to one step).
   * Natural reward: error = worth - expectation, so the error wears off as the expectation catches up.
   * Drug: the same error plus a surge that cannot be cancelled: error = max(worth - expectation + surge, surge).
   * @returns {{natural: {error: number, expects: number}[], drug: {error: number, expects: number}[]}}
   */
  function hijackRounds(rounds = CONFIG.hijack.rounds) {
    const H = CONFIG.hijack;
    const natural = [];
    const drug = [];
    let a = 0;
    let b = 0;
    for (let round = 0; round < rounds; round += 1) {
      const errorA = H.worth - a;
      a += H.alpha * errorA;
      natural.push({ error: errorA, expects: a });
      const errorB = Math.max(H.worth - b + H.surge, H.surge);
      b += H.alpha * errorB;
      drug.push({ error: errorB, expects: b });
    }
    return { natural, drug };
  }

  const models = { randomFrom, createLearner, learnTrial, dopamineSpikes, psth, restingValue, serotoninTrial, hijackRounds };

  const api = { models, CONFIG };
  if (typeof window !== 'undefined') window.GuideSignals = api;
}());

/**
 * factors-tree.js - draws the wood of the "vulnerability factors" tree (section #factors).
 *
 * WHAT IT DOES
 *   The classification is written in index.html as nested lists of links (the "beads").
 *   The stylesheet (css/factors.css, class .is-tree) stands that list up like a tree: the root at
 *   the bottom, the four families above it, their factors above them. This script draws what is
 *   missing, as SVG placed BEHIND the links:
 *     - roots under the root label, and a trunk that splits into one bough per family
 *     - on each family, a wavy stem that passes through its marbles (the factors are its fruits)
 *     - a small leaf beside each fruit, in the colour of the family, and one at the tip
 *
 * HOW IT WORKS
 *   Nothing is positioned by this script: it only MEASURES where the marbles are once the page is
 *   laid out, and draws curves between them. So the tree follows any window size, and it is drawn
 *   again whenever the size of the tree changes. Every branch is a filled shape that gets thinner
 *   from its base to its tip.
 *   The stem of a family lives inside the list of its factors, so that it swings with it when a
 *   factor is picked (see CONFIG.pluck in factors.js).
 *
 * Without JavaScript (or if this file fails) the class .is-tree is never added and the section
 * keeps its simpler look: a rod and four threads.
 */
(function () {
  'use strict';

  // --------------------------------------------------------------------------
  // PARAMETERS (pixels unless stated)
  // --------------------------------------------------------------------------
  const CONFIG = {
    bough: { base: 5, tip: 2.4, spread: 4.6 },     // trunk to family: half-width at the trunk, at the family, distance between two boughs inside the trunk
    limb: { base: 2.6, tip: 2.1 },                 // a family that grows on top of another one (narrow screens)
    stem: { base: 2.9, tip: 1.0, wave: 5 },        // the stem of a family: half-widths, and how far it bends between two fruits
    leaf: { length: 15, width: 6.5, lift: 0.5 },   // leaf beside a fruit: size, and its angle from the horizontal (radians)
    roots: [[-30, 24, 2.6], [-6, 28, 2.2], [24, 22, 2.4]],   // each root: how far sideways, how far down, half-width at the base
    samples: 20,                                   // points computed along one curve
    sameColumn: 6,                                 // two families whose marbles are closer than this sideways are one above the other
  };
  const NS = 'http://www.w3.org/2000/svg';

  // ---- small geometry helpers ------------------------------------------------------
  /** A point of a cubic curve (four [x, y] points) at t in 0..1. */
  const cubic = (P, t) => {
    const u = 1 - t;
    return [0, 1].map((k) => u * u * u * P[0][k] + 3 * u * u * t * P[1][k] + 3 * u * t * t * P[2][k] + t * t * t * P[3][k]);
  };
  /** Points along a cubic curve. */
  const sample = (P, count = CONFIG.samples) => Array.from({ length: count + 1 }, (_, i) => cubic(P, i / count));
  /**
   * The outline of a branch: a line of points that is `from` wide (half-width) at its first point
   * and `to` wide at its last one. Returns the "d" of an SVG path.
   */
  const taper = (points, from, to) => {
    const left = [];
    const right = [];
    let travelled = 0;
    const lengths = points.map((p, i) => { if (i) travelled += Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]); return travelled; });
    points.forEach((p, i) => {
      const a = points[Math.max(0, i - 1)];
      const b = points[Math.min(points.length - 1, i + 1)];
      const along = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const nx = -(b[1] - a[1]) / along;
      const ny = (b[0] - a[0]) / along;
      const half = from + (to - from) * (lengths[i] / (travelled || 1));
      left.push([p[0] + nx * half, p[1] + ny * half]);
      right.push([p[0] - nx * half, p[1] - ny * half]);
    });
    const line = left.concat(right.reverse()).map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`);
    return `M${line.join('L')}Z`;
  };
  /** A leaf: an almond that starts at `from` and points in the direction `angle` (radians). */
  const leaf = (from, angle, size = 1) => {
    const length = CONFIG.leaf.length * size;
    const width = CONFIG.leaf.width * size;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const tip = [from[0] + dx * length, from[1] + dy * length];
    const mid = [from[0] + dx * length * 0.45, from[1] + dy * length * 0.45];
    const f = (p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
    return `M${f(from)}Q${f([mid[0] - dy * width, mid[1] + dx * width])} ${f(tip)}Q${f([mid[0] + dy * width, mid[1] - dx * width])} ${f(from)}Z`;
  };

  class FactorsTree {
    /** @param {HTMLElement} tree the element that holds the root link and the list of families */
    constructor(tree) {
      this.tree = tree;
      this.root = tree.querySelector('.bead--root');
      this.families = [...tree.querySelectorAll('.family')];
      if (!this.root || !this.families.length) return;
      tree.classList.add('is-tree');
      // one drawing for roots, trunk and boughs, behind everything
      this.wood = this.svg('factors__wood');
      tree.insertBefore(this.wood, tree.firstChild);
      // one drawing per family for its stem and leaves, inside its list so that it swings with it
      this.stems = this.families.map((family) => {
        const drawing = this.svg('family__wood');
        const first = family.querySelector('.family__leaves li');
        first.insertBefore(drawing, first.firstChild);
        return drawing;
      });
      this.draw = this.draw.bind(this);
      this.pending = 0;
      const again = () => { cancelAnimationFrame(this.pending); this.pending = requestAnimationFrame(this.draw); };
      if (window.ResizeObserver) new ResizeObserver(again).observe(tree);
      window.addEventListener('load', again);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(again);
      this.draw();
    }

    svg(name) {
      const element = document.createElementNS(NS, 'svg');
      element.setAttribute('class', name);
      element.setAttribute('aria-hidden', 'true');
      element.setAttribute('focusable', 'false');
      return element;
    }

    /** Position of an element inside one of its positioned ancestors (not changed by a swing in progress). */
    offset(element, ancestor) {
      let x = 0;
      let y = 0;
      let node = element;
      while (node && node !== ancestor) { x += node.offsetLeft; y += node.offsetTop; node = node.offsetParent; }
      return node ? [x, y] : null;
    }

    /** Centre and radius of the marble of a link, inside `ancestor`. */
    marble(bead, ancestor) {
      const at = this.offset(bead, ancestor);
      if (!at) return null;
      const size = parseFloat(getComputedStyle(bead, '::before').width) || 20;
      const pad = parseFloat(getComputedStyle(bead).paddingLeft) || 0;
      return { x: at[0] + pad + size / 2, y: at[1] + bead.offsetHeight / 2, r: size / 2 };
    }

    draw() {
      const { tree, root } = this;
      const width = tree.clientWidth;
      if (!width) return;
      // --- where everything is
      const heads = this.families.map((family) => this.marble(family.querySelector('.bead--family'), tree));
      if (heads.some((head) => !head)) return;
      // the root stands under the middle of the families (as far as its own width allows)
      const middle = heads.reduce((sum, head) => sum + head.x, 0) / heads.length;
      const half = root.offsetWidth / 2;
      root.style.marginLeft = `${Math.round(Math.min(Math.max(0, middle - half), Math.max(0, width - half * 2)))}px`;
      const rootAt = this.offset(root, tree);
      const trunk = [rootAt[0] + half, rootAt[1] + 2];                       // where the wood leaves the label
      const foot = [rootAt[0] + half, rootAt[1] + root.offsetHeight - 2];    // where the roots leave it
      // fruits of each family, from the nearest to the family marble (the lowest) to the tip
      const fruits = this.families.map((family) => {
        const list = family.querySelector('.family__leaves');
        return [...list.querySelectorAll('.bead')].map((bead) => ({ bead, at: this.marble(bead, list), inTree: this.marble(bead, tree) })).reverse();
      });

      // --- roots, trunk and boughs
      const shapes = [];
      CONFIG.roots.forEach(([sideways, down, base]) => {
        const end = [foot[0] + sideways, foot[1] + down];
        shapes.push(taper(sample([foot, [foot[0], foot[1] + down * 0.6], [end[0] - sideways * 0.5, end[1]], end], 12), base, 0.4));
      });
      // a family right above another one (narrow screens) grows from the tip of that one, not from the trunk
      const below = heads.map((head, i) => {
        let found = -1;
        heads.forEach((other, k) => {
          if (k !== i && Math.abs(other.x - head.x) < CONFIG.sameColumn && other.y > head.y + 4 && (found < 0 || other.y < heads[found].y)) found = k;
        });
        return found;
      });
      const fromTrunk = heads.map((head, i) => i).filter((i) => below[i] < 0).sort((a, b) => heads[a].x - heads[b].x);
      fromTrunk.forEach((index, order) => {
        const head = heads[index];
        const start = [trunk[0] + (order - (fromTrunk.length - 1) / 2) * CONFIG.bough.spread, trunk[1]];
        const rise = start[1] - head.y;
        // leaves the trunk straight up, sweeps sideways, arrives under the marble from below
        const end = [head.x, head.y + head.r * 0.8];                       // stops at the edge of the marble: nothing is drawn across it
        const curve = [start, [start[0], start[1] - rise * 0.62], [end[0], end[1] + rise * 0.7], end];
        shapes.push(taper(sample(curve), CONFIG.bough.base, CONFIG.bough.tip));
      });
      heads.forEach((head, i) => {
        if (below[i] < 0) return;
        const tip = fruits[below[i]][fruits[below[i]].length - 1].inTree;
        const rise = tip.y - head.y;
        const curve = [[tip.x, tip.y], [tip.x + 7, tip.y - rise * 0.35], [head.x - 7, head.y + rise * 0.35], [head.x, head.y + head.r * 0.8]];
        shapes.push(taper(sample(curve), CONFIG.limb.base, CONFIG.limb.tip));
      });
      this.wood.innerHTML = `<path class="wood" d="${shapes.join('')}"/>`;

      // --- the stem of each family, with its leaves
      this.families.forEach((family, i) => {
        const list = family.querySelector('.family__leaves');
        const headInList = this.marble(family.querySelector('.bead--family'), family);
        const listAt = this.offset(list, family);
        const nodes = [[headInList.x - listAt[0], headInList.y - headInList.r * 0.8 - listAt[1]]].concat(fruits[i].map((fruit) => [fruit.at.x, fruit.at.y]));
        // a gentle wave: the stem bends to one side, then to the other, between two fruits
        let line = [];
        for (let k = 1; k < nodes.length; k += 1) {
          const a = nodes[k - 1];
          const b = nodes[k];
          const bend = CONFIG.stem.wave * (k % 2 ? 1 : -1);
          const part = sample([a, [a[0] + bend, a[1] + (b[1] - a[1]) * 0.35], [b[0] + bend, a[1] + (b[1] - a[1]) * 0.65], b], 8);
          line = line.concat(k > 1 ? part.slice(1) : part);
        }
        const leaves = fruits[i].map((fruit, k) => {
          if (fruit.bead.classList.contains('bead--ghost')) return '';
          // beside the fruit, on the side where there is no label, tilted up and down in turn
          const angle = Math.PI + CONFIG.leaf.lift * (k % 2 ? 1 : -1);
          const from = [fruit.at.x + Math.cos(angle) * fruit.at.r * 0.7, fruit.at.y + Math.sin(angle) * fruit.at.r * 0.7];
          return leaf(from, angle);
        });
        const top = fruits[i][fruits[i].length - 1];
        if (top && !top.bead.classList.contains('bead--ghost')) leaves.push(leaf([top.at.x, top.at.y - top.at.r * 0.7], -Math.PI / 2 + 0.25, 1.15));
        this.stems[i].innerHTML = `<path class="wood" d="${taper(line, CONFIG.stem.base, CONFIG.stem.tip)}"/><path class="leaf" d="${leaves.join('')}"/>`;
      });
    }
  }

  const element = document.querySelector('[data-factors]');
  if (element) window.__factorsTree = new FactorsTree(element);
}());

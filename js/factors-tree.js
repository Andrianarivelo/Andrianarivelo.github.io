/** Draw the wood between the actual link positions. Each link carries its own
 * botanical print, so the ink, label and accessible hit area move together. */
(function () {
  'use strict';

  // --------------------------------------------------------------------------
  // PARAMETERS (pixels unless stated)
  // --------------------------------------------------------------------------
  const CONFIG = {
    bough: { base: 3.1, tip: 1.4, spread: 1.1 },     // trunk to family: half-width at the trunk, at the family, distance between two boughs inside the trunk
    limb: { base: 2.6, tip: 2.1 },                 // a family that grows on top of another one (narrow screens)
    stem: { base: 1.8, tip: 0.55, wave: 3.5 },        // stem half-widths and bend between two leaves
    roots: [[-51, 24, 1.8], [-27, 38, 2], [-9, 29, 1.2], [7, 40, 2.4], [28, 32, 1.7], [47, 21, 1.6]],   // each root: how far sideways, how far down, half-width at the base
    samples: 20,                                   // points computed along one curve
    sameColumn: 6,                                 // horizontal tolerance for vertically stacked families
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
  // The stalk starts at (10, 40) in each block. This common registration point
  // lets very different silhouettes actually meet the same living stem.
  const SPECIMENS = {
    genetics: {
      blade: 'M10 40Q11 32 17 26Q8 25 10 21Q11 18 18 20Q12 15 15 12Q18 9 23 14Q20 5 24 6Q28 5 29 11Q29 5 37 2Q40 8 34 15Q42 11 43 15Q42 19 34 21Q43 21 41 25Q39 29 29 27Q35 33 29 33Q24 33 22 29Q15 34 10 40Z',
      veins: 'M11 39Q22 23 36 6M18 30L15 23M23 23L19 15M28 17L26 10M20 28L30 30M26 21L36 24M30 16L38 15'
    },
    environment: {
      blade: 'M10 40Q12 29 20 18Q28 8 46 3Q36 11 33 20Q28 33 16 34L10 40Z',
      veins: 'M11 39Q24 22 42 7M17 31L20 22M21 27L27 17M25 22L31 14M19 30L28 25M25 23L32 19'
    },
    development: {
      blade: 'M10 40Q17 33 21 24Q18 25 12 23L9 20L11 17L10 15L14 12L17 13L17 9L22 7L25 8L24 5L30 3L32 5L31 15L36 4L40 5L40 8L43 8L45 13L43 16L45 18Q40 23 31 25L24 25Q17 35 10 40Z',
      veins: 'M12 38L24 23M23 24Q15 20 14 16M24 23Q19 17 18 12M25 22L23 10M26 22L28 8M28 21L37 9M28 23L41 14M26 24L39 20'
    },
    lifestyle: {
      blade: 'M10 40L16 32Q8 29 9 22Q14 24 17 29L20 25Q14 23 15 16Q20 17 22 22L25 18Q20 16 21 11Q25 12 27 16L30 12Q27 8 29 6L32 10Q33 4 40 2L36 10Q41 7 44 8Q41 13 34 14L30 18Q36 15 41 16Q37 22 28 21L25 25Q32 22 37 24Q31 30 22 28L18 33Q26 30 31 32Q25 38 16 35L11 41Z',
      veins: 'M13 37Q24 23 37 6'
    },
    root: {
      blade: 'M16 33Q10 19 19 9Q29 13 25 24Q21 27 19 32Q21 25 23 22Q29 13 40 14Q39 24 30 27Q23 27 19 34L15 40Z',
      veins: 'M18 30Q17 20 19 14M22 29Q28 21 36 17'
    }
  };

  /** Print a leaf inside its anchor. Small rotations vary the foliage by node. */
  function plant(link, kind, index) {
    const drawing = document.createElementNS(NS, 'svg');
    drawing.setAttribute('class', 'botanical-leaf');
    drawing.setAttribute('viewBox', '0 0 48 44');
    drawing.setAttribute('aria-hidden', 'true');
    drawing.setAttribute('focusable', 'false');
    const { blade, veins } = SPECIMENS[kind];
    const tilt = [0, -9, 7, -4, 4][index % 5];
    drawing.innerHTML = `<g class="leaf-spring"><g transform="rotate(${tilt} 10 40)"><path class="blade" d="${blade}"/><path class="veins" d="${veins}"/></g></g>`;
    link.prepend(drawing);
  }

  /** Draw a thin terminal shoot. Miniature blades share a species with the
   * branch beneath them, but stay outside its controls and labels. */
  function terminalShoot(from, species, index) {
    const [x, y] = from;
    const reach = [13, 23, 16, 11][index];
    const curve = [from, [x - 3, y - 17], [x - 6, 0], [x + reach, -13]];
    const leaves = [0.61, 0.79, 0.97].map((t, k) => {
      const [lx, ly] = cubic(curve, t);
      const size = [0.28, 0.38, 0.23][k] + 0.012 * index;
      const angle = [-54, 35, -13][k] + (index - 1) * 7;
      return `<path fill="currentColor" transform="translate(${lx} ${ly}) rotate(${angle}) scale(${size}) translate(-10 -40)" d="${species.blade}"/>`;
    });
    return `<g class="terminal-shoot" style="transform-origin:${x}px ${y}px"><path fill="currentColor" d="${taper(sample(curve), 0.85, 0.25)}"/>${leaves.join('')}</g>`;
  }

  class FactorsTree {
    /** @param {HTMLElement} tree the element that holds the root link and the list of families */
    constructor(tree) {
      this.tree = tree;
      this.root = tree.querySelector('.bead--root');
      this.families = [...tree.querySelectorAll('.family')];
      if (!this.root || !this.families.length) return;
      tree.classList.add('is-tree');
      plant(this.root, 'root', 0);
      this.families.forEach((family) => {
        const kind = Object.keys(SPECIMENS).find((key) => family.classList.contains('family--' + key));
        family.querySelectorAll('.bead').forEach((link, index) => plant(link, kind || 'root', index));
      });
      // Three broken ink strokes show the same pressure front crossing the canopy.
      // Keep this layer independent of the wood, which is redrawn on resize.
      const wind = this.svg('canopy-wind');
      wind.setAttribute('viewBox', '0 0 800 240');
      wind.setAttribute('preserveAspectRatio', 'none');
      wind.innerHTML = `
        <path pathLength="1" d="M-55 176C45 182 93 98 184 114S332 203 395 140C447 86 378 62 374 108C370 152 465 151 540 94S687 27 853 53"/>
        <path pathLength="1" d="M-60 191C61 195 104 112 186 125S305 185 360 172Q396 175 437 150C519 151 572 57 672 48S767 49 856 62"/>
        <path pathLength="1" d="M-45 150C38 150 87 90 154 92S278 136 314 135Q416 154 486 115C568 90 602 25 704 22S793 27 852 32"/>`;
      tree.prepend(wind);
      // Draw the wood above the passing wind, behind the botanical links.
      this.wood = this.svg('factors__wood');
      wind.after(this.wood);
      // one drawing per family for its stem and leaves, inside its list so that it moves with the links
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
      // The breeze keeps its phase when the reader leaves and returns.
      if (window.IntersectionObserver) {
        new IntersectionObserver(([entry]) => {
          tree.classList.toggle('has-breeze', entry.isIntersecting);
        }).observe(tree);
      } else {
        tree.classList.add('has-breeze');
      }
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

    /** Locate the base of the leaf's petiole, independent of hover transforms. */
    petiole(bead, ancestor) {
      const at = this.offset(bead, ancestor);
      if (!at) return null;
      const linkStyle = getComputedStyle(bead);
      // The SVG has an explicit 48:44 aspect and is vertically centred by flex.
      const size = parseFloat(getComputedStyle(bead.querySelector('.botanical-leaf')).width) || 32;
      const x = at[0] + parseFloat(linkStyle.borderLeftWidth || 0) + parseFloat(linkStyle.paddingLeft || 0);
      return { x: x + size * 10 / 48, y: at[1] + bead.offsetHeight / 2 + size * 18 / 48 };
    }

    draw() {
      const { tree, root } = this;
      const width = tree.clientWidth;
      if (!width) return;
      // --- where everything is
      const heads = this.families.map((family) => this.petiole(family.querySelector('.bead--family'), tree));
      if (heads.some((head) => !head)) return;
      // the root stands under the middle of the families (as far as its own width allows)
      const middle = heads.reduce((sum, head) => sum + head.x, 0) / heads.length;
      const rootBase = this.petiole(root, root);
      root.style.marginLeft = `${Math.round(Math.max(0, Math.min(middle - rootBase.x, width - root.offsetWidth)))}px`;
      const rootAt = this.petiole(root, tree);
      const trunk = [rootAt.x, rootAt.y];
      const foot = trunk;
      const fruits = this.families.map((family) => {
        const list = family.querySelector('.family__leaves');
        return [...list.querySelectorAll('.bead')].map((bead) => ({ bead, at: this.petiole(bead, list), inTree: this.petiole(bead, tree) })).reverse();
      });
      // A gust enters at the upper left and travels across the actual layout.
      // The crosswind delay also works when four columns collapse to two.
      const delayAt = ({x, y}) => (2.3 * x / width + 0.35 * y / tree.clientHeight).toFixed(2) + 's';
      this.families.forEach((family, i) => {
        family.style.setProperty('--wind-delay', delayAt(heads[i]));
        fruits[i].forEach(({bead, inTree}) => bead.style.setProperty('--wind-delay', delayAt(inTree)));
        this.stems[i].style.setProperty('--wind-delay', delayAt(fruits[i][fruits[i].length - 1].inTree));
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
        // leaves the trunk straight up, sweeps sideways, arrives at the family leaf
        const end = [head.x, head.y];
        const curve = [start, [start[0], start[1] - rise * 0.62], [end[0], end[1] + rise * 0.7], end];
        shapes.push(taper(sample(curve), CONFIG.bough.base, CONFIG.bough.tip));
      });
      heads.forEach((head, i) => {
        if (below[i] < 0) return;
        const tip = fruits[below[i]][fruits[below[i]].length - 1].inTree;
        const rise = tip.y - head.y;
        const curve = [[tip.x, tip.y], [tip.x + 7, tip.y - rise * 0.35], [head.x - 7, head.y + rise * 0.35], [head.x, head.y]];
        shapes.push(taper(sample(curve), CONFIG.limb.base, CONFIG.limb.tip));
      });
      // Side rootlets bifurcate from each taproot, picking up its tangent.
      CONFIG.roots.forEach(([side, depth]) => {
        const base = [foot[0] + side * 0.36, foot[1] + depth * 0.7];
        const point = [base[0] + side * 0.4, base[1] + 8];
        shapes.push(taper(sample([base, [base[0] + side * 0.18, base[1]], [point[0] - 3, point[1] - 4], point], 9), 0.85, 0.15));
      });
      this.wood.innerHTML = `<path class="wood" d="${shapes.join('')}"/>`;

      // --- the stem of each family, with its leaves
      this.families.forEach((family, i) => {
        const list = family.querySelector('.family__leaves');
        const headInList = this.petiole(family.querySelector('.bead--family'), family);
        const listAt = this.offset(list, family);
        // The spine lives left of the controls. Each fork sends a fine twig
        // into the precise base of the corresponding clickable specimen.
        const nodes = [[headInList.x - listAt[0], headInList.y - listAt[1]]];
        const twigs = [];
        fruits[i].forEach(({ at }, k) => {
          const x = Math.max(1.2, at.x - 11 + 2.4 * Math.sin(i + k));
          const join = [x, at.y + 13];
          nodes.push(join);
          twigs.push(taper(sample([join, [x + 1, join[1] - 6], [at.x - 4, at.y + 4], [at.x, at.y]], 8), 0.95, 0.45));
        });
        // a gentle wave: the stem bends to one side, then to the other, between two leaf stalks
        let line = [];
        for (let k = 1; k < nodes.length; k += 1) {
          const a = nodes[k - 1];
          const b = nodes[k];
          const bend = CONFIG.stem.wave * (k % 2 ? 1 : -1);
          const part = sample([a, [a[0] + bend, a[1] + (b[1] - a[1]) * 0.35], [b[0] + bend, a[1] + (b[1] - a[1]) * 0.65], b], 8);
          line = line.concat(k > 1 ? part.slice(1) : part);
        }
        const species = Object.keys(SPECIMENS).find((key) => family.classList.contains('family--' + key));
        const tip = terminalShoot(nodes[nodes.length - 1], SPECIMENS[species] || SPECIMENS.root, i);
        this.stems[i].innerHTML = `<path class="wood" d="${taper(line, CONFIG.stem.base, CONFIG.stem.tip)}${twigs.join('')}"/>${tip}`;
      });
    }
  }

  const element = document.querySelector('[data-factors]');
  if (element) window.__factorsTree = new FactorsTree(element);
}());

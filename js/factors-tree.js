/** Draw the wood between the actual link positions. Each link carries its own
 * botanical print, so the ink, label and accessible hit area move together. */
(function () {
  'use strict';

  // --------------------------------------------------------------------------
  // PARAMETERS (pixels unless stated)
  // --------------------------------------------------------------------------
  const CONFIG = {
    trunk: { designWidth: 700, minScale: .7, maxScale: 1.12 },
    bough: { base: 10, tip: 1.55 },                  // branch half-width at its collar and at the leaf
    limb: { base: 2.6, tip: 2.1 },                 // a family that grows on top of another one (narrow screens)
    stem: { base: 1.8, tip: 0.55, wave: 3.5 },        // stem half-widths and bend between two leaves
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
   * and `to` wide at its last one. A positive leadIn feathers the start of a grain cut.
   */
  const taper = (points, from, to, leadIn = 0) => {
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
      const width = from + (to - from) * (lengths[i] / (travelled || 1));
      const half = leadIn ? width * Math.min(1, lengths[i] / leadIn) : width;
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

  /** A secondary twig grows out of the wood, carrying a spray of printed leaves. */
  function boughSpray(at, species, index, size, toward) {
    const twig = [[0, 0], [toward * 8, -14], [toward * 37, -17], [toward * 45, -54]];
    const leaves = [0.26, .43, .56, .71, .86, 1].map((t, n) => {
      const [x, y] = cubic(twig, t);
      const pointsRight = n % 2 ? toward > 0 : toward < 0;
      const scale = [.49, .58, .48, .54, .4, .34][n];
      const angle = pointsRight ? 16 + 6 * index : -68 - 5 * index;
      return '<g opacity="' + (.73 + (n % 3) * .12) + '" transform="translate(' + x + ' ' + y + ') rotate('
        + angle + ') scale(' + scale + ') translate(-10 -40)"><path fill="currentColor" d="' + species.blade
        + '"/><path fill="none" stroke="#632f2b" stroke-width="1.25" d="' + species.veins + '"/></g>';
    });
    return '<g class="bough-spray" transform="translate(' + at.join(' ') + ') scale(' + size + ')"><g class="twig-flex">'
      + '<path fill="currentColor" d="' + taper(sample(twig), 1.65, .42) + '"/>' + leaves.join('') + '</g></g>';
  }

  /** Relief-print block, with the ground at y=0 and a rounded crown inside the fork.
   * The broad foot breaks into buttress roots. The cuts follow their grain. */
  function carvedTrunk(x, y, sx, sy) {
    return `<g class="tree-trunk" transform="translate(${x} ${y}) scale(${sx} ${sy})">
      <path fill="#ebcaa2" d="M-65 18C-49 14-30 7-24-5C-17-20-24-31-19-47C-17-54-16-60-12-64
        C-7-69 3-69 8-65C11-61 11-56 13-50C20-35 11-25 16-10
        Q19 2 34 8L61 15Q37 14 26 10Q18 7 15 9Q14 15 27 26Q15 23 7 15Q3 10 0 14
        Q-4 23-5 34Q-10 27-9 13Q-18 17-28 25Q-26 19-17 11Q-14 8-20 9Q-41 17-65 18Z"/>
      <g fill="#94583b">
        <path d="M-52 15Q-22 8-18-10C-15-23-20-29-15-43C-17-26-10-19-14-6Q-20 9-52 15Z"/>
        <path d="M-26 21Q-9 8-7-4Q-4-16-9-24C0-16-1-3-6 4Q-11 13-26 21Z"/>
        <path d="M24 22Q9 11 8 0Q7-10 12-19Q10-6 14 4Q16 13 24 22Z"/>
        <path d="M44 12Q19 9 14-4Q17 5 31 8Z"/>
      </g>
      <g fill="none" stroke="#ad744d" stroke-linecap="round">
        <path d="M-16-4Q-10-16-13-25M2 12Q6 1 4-8M-5-26C-13-38-8-44-5-48
          C1-44 4-34-5-26ZM-5-32Q-8-38-5-41Q-2-38-5-32Z"/>
        <path d="M-6-21C5-28 9-40 5-49M-14 4L-20 10" stroke-width=".8"/>
      </g>
      <path fill="none" stroke="#dfae7c" stroke-width="1.25" stroke-linecap="round"
        d="M-54 15q-10 5-16 4m28-7q-6-3-13-1M-22 20q-6 6-14 7m31 3q1 7-4 12m32-19q7 6 13 7m14-17q11 5 18 2"/>
    </g>`;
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
      this.wood = this.svg('factors__wood');
      tree.prepend(this.wood);
      // one drawing per family for its stem and leaves, inside its list so that it moves with the links
      this.stems = this.families.map((family) => {
        const drawing = this.svg('family__wood');
        const first = family.querySelector('.family__leaves li');
        first.insertBefore(drawing, first.firstChild);
        return drawing;
      });
      // Each selection travels down its own branch to the common trunk.
      const selectedBranch = () => {
        this.families.forEach((family, index) => {
          const picked = Boolean(family.querySelector('.bead.is-current'));
          family.classList.toggle('has-selection', picked);
          const vein = this.wood.querySelector(`[data-branch="${index}"]`);
          if (vein) vein.classList.toggle('has-selection', picked);
        });
      };
      this.syncSelection = selectedBranch;
      const selection = new MutationObserver(selectedBranch);
      selection.observe(tree, { attributes: true, subtree: true, attributeFilter: ['aria-current'] });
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
      // Keep the edge of the wood beside the clickable root label even on phones.
      const size = CONFIG.trunk;
      const sx = Math.max(size.minScale, Math.min(size.maxScale, width / size.designWidth));
      const sy = Math.min(1.15, (rootAt.y - Math.max(...heads.map((head) => head.y))) / 142);
      const foot = [rootAt.x - 18 * sx, rootAt.y];
      // Structural layers share the same ground-level hinge in their own coordinates.
      const familiesList = this.families[0].parentElement;
      this.wood.style.setProperty('--ground-y', foot[1] + 'px');
      familiesList.style.setProperty('--ground-y', (foot[1] - this.offset(familiesList, tree)[1]) + 'px');
      root.style.setProperty('--ground-y', (foot[1] - this.offset(root, tree)[1]) + 'px');
      const fruits = this.families.map((family) => {
        const list = family.querySelector('.family__leaves');
        return [...list.querySelectorAll('.bead')].map((bead) => ({ bead, at: this.petiole(bead, list), inTree: this.petiole(bead, tree) })).reverse();
      });
      // A gust enters at the upper left and travels across the actual layout.
      // The crosswind delay also works when four columns collapse to two.
      const delayAt = ({x, y}) => (2.3 * x / width + 0.35 * y / tree.clientHeight).toFixed(2) + 's';
      this.families.forEach((family, i) => {
        family.style.setProperty('--wind-delay', delayAt(heads[i]));
        const hinge = this.petiole(family.querySelector('.bead--family'), family);
        family.style.setProperty('--branch-pivot', hinge.x + 'px ' + hinge.y + 'px');
        fruits[i].forEach(({bead, inTree}) => bead.style.setProperty('--wind-delay', delayAt(inTree)));
        this.stems[i].style.setProperty('--wind-delay', delayAt(fruits[i][fruits[i].length - 1].inTree));
      });

      // --- roots, trunk and boughs
      const shapes = [];
      const veins = [];
      const trace = (curve, index) => {
        const points = sample(curve).reverse().map(point => point.join(' '));
        veins.push(`<path class="sap" data-branch="${index}" pathLength="1" d="M${points.join('L')}"/>`);
      };
      const grain = [];
      const sprays = [];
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
        // Limbs leave at different heights along the same trunk. Carve a
        // narrow shadow inside each limb, stopping before the delicate tip.
        const side = head.x < foot[0] ? -1 : 1;
        const outside = fromTrunk.length > 2 && (order === 0 || order === fromTrunk.length - 1);
        // The upper limbs start inside the bole, with overlapping bases and upright tangents.
        // Their inner edges form the fork itself at every viewport size.
        const join = [foot[0] + side * (outside ? 4 : 2) * sx, foot[1] - (outside ? 39 : 48) * sy];
        const collar = [foot[0] + side * (outside ? 16 : 5) * sx, join[1] - (outside ? 25 : 43) * sy];
        const end = [head.x, head.y];
        const bend = [.47, .77, .48, .81][index];
        const curve = [join, collar, [head.x + side * (index % 2 ? 18 : -10) * sx, head.y + (join[1] - head.y) * bend], end];
        shapes.push(taper(sample(curve), CONFIG.bough.base * sx, CONFIG.bough.tip));
        trace(curve, index);
        const cut = sample(curve, 32).slice(2, 25).map(([x, y], i) => [x, y + 2.8 * sx * (1 - i / 25)]);
        grain.push(taper(cut, 1.1 * sx, .15, 20 * sx));
        const kind = this.families[index].querySelector('.bead--family').dataset.factor;
        const scale = Math.min(1, Math.abs(head.x - join[0]) / 140);
        const first = boughSpray(cubic(curve, outside ? .56 : .69), SPECIMENS[kind], index, scale, side);
        const second = outside ? boughSpray(cubic(curve, .79), SPECIMENS[kind], index, scale * .58, -side) : '';
        sprays.push('<g style="color:var(--tint-' + kind + ');--wind-delay:' + delayAt(head) + '">' + first + second + '</g>');
      });
      heads.forEach((head, i) => {
        if (below[i] < 0) return;
        const tip = fruits[below[i]][fruits[below[i]].length - 1].inTree;
        const rise = tip.y - head.y;
        const curve = [[tip.x, tip.y], [tip.x + 7, tip.y - rise * 0.35], [head.x - 7, head.y + rise * 0.35], [head.x, head.y]];
        shapes.push(taper(sample(curve), CONFIG.limb.base, CONFIG.limb.tip));
        trace(curve, i);
      });
      this.wood.innerHTML = sprays.join('') + `<path fill="#ebcaa2" d="${shapes.join('')}"/>
        ${carvedTrunk(foot[0], foot[1], sx, sy)}<path fill="#af7952" d="${grain.join('')}"/>${veins.join('')}`;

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
        // Short twigs face away from the words, into the column gutter.
        const fern = nodes.slice(1).map(([x, y], n) => {
          const size = .29 + .06 * ((i + n) % 3);
          return `<g transform="translate(${x} ${y - 4}) scale(${-size} ${size}) rotate(-19) translate(-10 -40)" opacity=".78">
            <path fill="currentColor" d="${SPECIMENS[species].blade}"/>
            <path fill="none" stroke="#632f2b" stroke-width="1.7" d="${SPECIMENS[species].veins}"/></g>`;
        }).join('');
        const tip = terminalShoot(nodes[nodes.length - 1], SPECIMENS[species] || SPECIMENS.root, i);
        this.stems[i].innerHTML = `<path class="wood" d="${taper(line, CONFIG.stem.base, CONFIG.stem.tip)}${twigs.join('')}"/>${fern}${tip}`;
      });
      this.syncSelection();
    }
  }

  const element = document.querySelector('[data-factors]');
  if (element) window.__factorsTree = new FactorsTree(element);
}());

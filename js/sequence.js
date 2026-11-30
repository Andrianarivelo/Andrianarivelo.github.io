/**
 * sequence.js - plays a pre-rendered image sequence on a <canvas>.
 *
 * The 3D objects of the site (brain, dopamine molecule) were rendered in
 * Blender as seamless turntables: N frames for one full rotation. Drawing
 * frame k on a canvas gives the illusion of a real-time 3D object that can be
 * driven by the cursor or by the scroll position, at almost no CPU cost.
 *
 * Markup:  <canvas class="seq" data-seq="brain" data-frames="48"></canvas>
 * Frames:  assets/seq/<name>/000.webp ... 047.webp
 *
 * Usage:
 *   const brain = new ImageSequence(canvas);
 *   brain.loadFirst();       // frame 0 only (cheap, awaitable)
 *   brain.loadRest();        // the other frames, when the object is about to be animated
 *   brain.setFrame(12.4);    // any real number, wraps around (loop)
 *   brain.setProgress(0.5);  // 0..1 = one full turn
 */
(function () {
  'use strict';

  // --------------------------------------------------------------------------
  // PARAMETERS
  // --------------------------------------------------------------------------
  const SEQUENCE_ROOT = './assets/seq/';   // folder that contains one sub-folder per sequence
  const EXTENSION = 'webp';
  const DIGITS = 3;                        // 000.webp, 001.webp ...

  class ImageSequence {
    /** @param {HTMLCanvasElement} canvas element carrying data-seq and data-frames */
    constructor(canvas) {
      this.canvas = canvas;
      this.context = canvas.getContext('2d');
      this.name = canvas.dataset.seq;
      this.count = Number(canvas.dataset.frames) || 1;
      this.images = new Array(this.count).fill(null);  // loaded HTMLImageElements
      this.current = -1;                                // index currently painted
      this.wanted = 0;                                  // index requested by the page
    }

    /** URL of frame i. */
    url(index) {
      return `${SEQUENCE_ROOT}${this.name}/${String(index).padStart(DIGITS, '0')}.${EXTENSION}`;
    }

    /** Load one frame; resolves even on error so that a missing file never blocks the page. */
    loadFrame(index) {
      return new Promise((resolve) => {
        const image = new Image();
        image.decoding = 'async';
        image.onload = () => {
          this.images[index] = image;
          if (this.current === -1 || index === this.wanted) this.paint(this.wanted);
          resolve(true);
        };
        image.onerror = () => resolve(false);
        image.src = this.url(index);
      });
    }

    /**
     * Load frame 0 only.
     * @returns {Promise} resolved as soon as the first frame is on screen
     */
    loadFirst() {
      if (!this.first) this.first = this.loadFrame(0);
      return this.first;
    }

    /** Load every other frame in the background (safe to call several times). */
    loadRest() {
      if (this.restRequested) return;
      this.restRequested = true;
      this.loadFirst().then(() => {
        for (let index = 1; index < this.count; index += 1) this.loadFrame(index);
      });
    }

    /** Paint the loaded frame closest to the requested index. */
    paint(index) {
      let image = this.images[index];
      if (!image) {
        // frame not there yet: fall back to the nearest loaded neighbour
        for (let step = 1; step < this.count && !image; step += 1) {
          image = this.images[(index + step) % this.count] || this.images[(index - step + this.count) % this.count];
        }
      }
      if (!image) return;
      const { canvas, context } = this;
      if (canvas.width !== image.naturalWidth) {
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
      }
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0);
      this.current = index;
    }

    /** Show a frame; any real number is accepted and wrapped into 0..count-1. */
    setFrame(value) {
      const index = ((Math.round(value) % this.count) + this.count) % this.count;
      this.wanted = index;
      if (index !== this.current) this.paint(index);
    }

    /** Show the frame at a fraction of one full turn (0..1, wraps). */
    setProgress(progress) {
      this.setFrame(progress * this.count);
    }
  }

  window.ImageSequence = ImageSequence;
}());

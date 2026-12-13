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
  const FRAME_CONCURRENCY = 4;  // leave bandwidth for chapter artwork and fonts
  const DIGITS = 3;                        // 000.webp, 001.webp ...

  class ImageSequence {
    /** @param {HTMLCanvasElement} canvas element carrying data-seq and data-frames */
    constructor(canvas) {
      this.canvas = canvas;
      this.context = canvas.getContext('2d');
      this.name = canvas.dataset.seq;
      this.blend = canvas.hasAttribute('data-blend');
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
          this.setFrame(this.wanted);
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
        let nextFrame = 1;
        const fetchFrames = async () => {
          while (nextFrame < this.count) {
            const index = nextFrame++;
            await this.loadFrame(index);
          }
        };
        for (let slot = 0; slot < Math.min(FRAME_CONCURRENCY, this.count - 1); slot++) fetchFrames();
      });
    }

    /** Paint the loaded frame closest to the requested index. */
    paint(index) {
      let frame = index;
      // Retain the nearest loaded image and skip the canvas write if it is already visible.
      for (let step = 1; !this.images[frame] && step <= Math.ceil(this.count / 2); step++) {
        const ahead = (index + step) % this.count;
        const behind = (index - step + this.count) % this.count;
        frame = this.images[ahead] ? ahead : behind;
      }
      const image = this.images[frame];
      if (!image || this.current === frame) return;
      const { canvas, context } = this;
      if (!this.blend && canvas.width !== image.naturalWidth) {
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
      }
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      this.current = frame;
    }

    /** Show a frame; any real number is accepted and wrapped into 0..count-1. */
    setFrame(value) {
      const position = ((value % this.count) + this.count) % this.count;
      const index = Math.round(position) % this.count;
      this.wanted = position;
      // Mix premultiplied colours and alpha so the transparent silhouette stays
      // solid. Only the slow hero turntable needs fractional frames.
      if (this.blend) {
        if (position === this.current) return;
        const lower = Math.floor(position);
        const first = this.images[lower], second = this.images[(lower + 1) % this.count];
        if (first && second) {
          const { canvas, context } = this;
          const weight = position - lower;
          context.clearRect(0, 0, canvas.width, canvas.height);
          context.save();
          context.globalAlpha = 1 - weight;
          context.drawImage(first, 0, 0, canvas.width, canvas.height);
          context.globalCompositeOperation = 'lighter';
          context.globalAlpha = weight;
          context.drawImage(second, 0, 0, canvas.width, canvas.height);
          context.restore();
          this.current = position;
          return;
        }
      }
      if (index !== this.current) this.paint(index);
    }

    /** Show the frame at a fraction of one full turn (0..1, wraps). */
    setProgress(progress) {
      this.setFrame(progress * this.count);
    }
  }

  window.ImageSequence = ImageSequence;
}());

// Draws what is leaving the app (after the limiter) as a thin moving line.
// The drawing loop runs only while there is sound and the page is visible.

export class Wave {
  constructor(canvas, engine) {
    this.canvas = canvas;
    this.engine = engine;
    this.running = false;
    this._quiet = 0;
    this._skip = 0;
    engine.addEventListener("status", () => {
      if (this.running || document.hidden || ++this._skip < 5) return;
      this._skip = 0;
      if (engine.output.peak() > 0.0005) this._start();
    });
  }

  _start() {
    this.running = true;
    this._quiet = 0;
    this.canvas.dataset.active = "true";
    const draw = () => {
      const heard = this._draw();
      this._quiet = heard ? 0 : this._quiet + 1;
      if (this._quiet > 30 || document.hidden) {
        this.running = false;
        this.canvas.dataset.active = "false";
        return;
      }
      requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);
  }

  _draw() {
    const { canvas } = this;
    const tap = this.engine.output.tap;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(canvas.clientWidth * ratio), height = Math.round(canvas.clientHeight * ratio);
    if (canvas.width !== w || canvas.height !== height) Object.assign(canvas, { width: w, height });
    if (!this._buf || this._buf.length !== tap.fftSize) this._buf = new Float32Array(tap.fftSize);
    const buf = this._buf;
    tap.getFloatTimeDomainData(buf);
    const g = canvas.getContext("2d");
    g.clearRect(0, 0, w, height);
    g.strokeStyle = getComputedStyle(canvas).color;
    g.lineWidth = 2.5 * ratio;
    g.lineJoin = "round";
    g.beginPath();
    let peak = 0;
    const points = 90, count = Math.min(buf.length, 2048);
    for (let i = 0; i <= points; i++) {
      const v = buf[Math.min(count - 1, Math.floor((i / points) * count))];
      peak = Math.max(peak, Math.abs(v));
      // Quiet sound still shows, and the loudest just fills the strip.
      const taper = Math.sin((i / points) * Math.PI);
      const y = height / 2 - Math.tanh(v * 14) * taper * (height / 2 - 3 * ratio);
      if (i) g.lineTo((i / points) * w, y);
      else g.moveTo(0, y);
    }
    g.stroke();
    return peak > 0.0005;
  }
}

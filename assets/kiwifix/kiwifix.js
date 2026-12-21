/* KiwiFix mascot · 4.1 | Keep the assets and this classic script together. */
(() => {
  'use strict';
  if (!window.customElements || customElements.get('kiwi-mascot')) return;
  const root = new URL('.', document.currentScript.src);
  const asset = name => new URL(name, root).href;
  const views = {
    logo:  { yaw: 0, tilt: 0, span: 4.12, target: [0, 1.18, 0] },
    right: { yaw: -179, tilt: 17, span: 4.32, target: [0, 1.18, 0] }
  };
  const rad = Math.PI / 180;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function dispose(scene) {
    if (!scene) return;
    const materials = new Set();
    scene.traverse(o => {
      o.geometry?.dispose();
      if (o.material) [o.material].flat().forEach(m => materials.add(m));
    });
    materials.forEach(m => m.dispose());
  }

  // Studio lights remain fixed as the user moves the orthographic camera.
  function studio(T, scene, center) {
    scene.add(new T.HemisphereLight(0xfffeff, 0xdde6ed, 1.50));
    function light(color, power, x, y, z) {
      const sun = new T.DirectionalLight(color, power);
      sun.position.set(x, y, z).normalize().multiplyScalar(8).add(center);
      sun.target.position.copy(center);
      scene.add(sun, sun.target);
    }
    light(0xfffaf6, 1.88, -.61, .95, 1.1);
    light(0xf1f9ff, .55, 1.12, .19, .86);
    light(0xfffeff, 2.04, .84, .95, -1.21);
    light(0xf4f8ff, .70, -.80, .14, -.61);
  }

  class KiwiMascot extends HTMLElement {
    static get observedAttributes() { return ['view']; }
    constructor() {
      super();
      const shadow = this.attachShadow({mode: 'open'});
      const style = document.createElement('style');
      style.textContent = [
        ':host{display:block;width:100%;aspect-ratio:3/2;position:relative;isolation:isolate}',
        ':host([hidden]){display:none}',
        ':host(:focus-visible){outline:2px solid #da4300;outline-offset:4px;border-radius:8px}',
        'canvas,img{position:absolute;inset:0;width:100%;height:100%;display:block;object-fit:contain;user-select:none;-webkit-user-select:none;-webkit-user-drag:none}',
        'img{pointer-events:none}',
        'canvas{cursor:grab;touch-action:pan-y pinch-zoom}',
        'canvas:active{cursor:grabbing}',
        '[hidden]{display:none}'
      ].join('');
      this.poster = document.createElement('img');
      this.poster.alt = '';
      this.poster.decoding = 'async';
      this.poster.loading = 'lazy';
      this.canvas = document.createElement('canvas');
      this.canvas.hidden = true;
      this.canvas.setAttribute('aria-hidden', 'true');
      shadow.append(style, this.poster, this.canvas);
      this.canvas.addEventListener('pointerdown', e => {
        if (e.button !== 0 || !e.isPrimary) return;
        this.move = null;
        this.drag = {x:e.clientX, y:e.clientY, id:e.pointerId};
        this.canvas.setPointerCapture(e.pointerId);
      });
      this.canvas.addEventListener('pointermove', e => {
        const p = this.drag;
        if (!p || p.id !== e.pointerId) return;
        const scale = Math.PI / Math.max(this.clientWidth * .67, 120);
        this.rotate((p.x - e.clientX) * scale, e.pointerType === 'touch' ? 0 : (e.clientY - p.y) * scale);
        p.x = e.clientX; p.y = e.clientY;
      });
      for (const kind of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        this.canvas.addEventListener(kind, e => { if (e.pointerId === this.drag?.id) this.drag = null; });
      }
      this.canvas.addEventListener('dblclick', () => this.reset());
      this.canvas.addEventListener('webglcontextlost', e => {
        e.preventDefault();
        this.canvas.hidden = true;
        this.poster.hidden = false;
      });
      this.canvas.addEventListener('webglcontextrestored', () => this.requestFrame());
      this.addEventListener('keydown', e => {
        if (!this.renderer || e.altKey || e.metaKey || e.ctrlKey) return;
        const keys = {ArrowLeft:[-.18,0],ArrowRight:[.18,0],ArrowUp:[0,.12],ArrowDown:[0,-.12]};
        if (e.key === 'Home') this.reset();
        else if (Object.hasOwn(keys, e.key)) this.rotate(...keys[e.key]);
        else return;
        e.preventDefault();
      });
    }
    get view() { return this.getAttribute('view') === 'right' ? 'right' : 'logo'; }
    setView(view) {
      if (!Object.hasOwn(views, view)) return;
      if (this.view === view) this.reset();
      else this.setAttribute('view', view);
    }
    reset() {
      const preset = views[this.view];
      const yaw = preset.yaw * rad;
      const tilt = preset.tilt * rad;
      this.poster.src = asset(this.view === 'right' ? 'kiwi-v41-right.webp' : 'kiwi-v41.webp');
      this.drag = null;
      if (this.renderer && this.visible && !reduced.matches) {
        const delta = yaw - this.yaw;
        this.move = {start:performance.now(), a:this.yaw, b:this.tilt, dy:Math.atan2(Math.sin(delta),Math.cos(delta)), dt:tilt - this.tilt};
      } else {
        this.move = null; this.yaw = yaw; this.tilt = tilt;
      }
      this.requestFrame();
    }
    rotate(x, y) {
      this.move = null;
      this.yaw += x;
      this.tilt = clamp(this.tilt + y, -1.3, 1.3);
      this.requestFrame();
    }
    attributeChangedCallback() { if (this.isConnected) this.reset(); }
    connectedCallback() {
      if (!this.hasAttribute('role')) this.setAttribute('role','img');
      if (!this.hasAttribute('aria-label') && !this.hasAttribute('aria-labelledby')) {
        this.setAttribute('aria-label', document.documentElement.lang.startsWith('zh') ? 'KiwiFix 双手握扳手的奇异鸟' : 'KiwiFix kiwi holding a spanner');
      }
      this.reset();
      if (location.protocol === 'file:' || navigator.connection?.saveData || !window.WebGL2RenderingContext || !window.ResizeObserver) return;
      this.resize = new ResizeObserver(() => this.requestFrame());
      this.resize.observe(this);
      const visible = state => {
        this.visible = state;
        if (state) {
          if (!this.pending && !this.renderer) this.load();
          else this.requestFrame();
        } else {
          cancelAnimationFrame(this.frame); this.frame = 0;
        }
      };
      if (window.IntersectionObserver) {
        this.observer = new IntersectionObserver(entries => visible(entries[entries.length-1].isIntersecting));
        this.observer.observe(this);
      } else visible(true);
    }
    disconnectedCallback() {
      this.visible = false;
      this.resize?.disconnect();
      this.observer?.disconnect();
      this.pending?.abort(); this.pending = null;
      cancelAnimationFrame(this.frame); this.frame = 0;
      dispose(this.scene);
      this.renderer?.dispose();
      this.renderer = this.scene = this.camera = null;
      this.widthUsed = this.heightUsed = 0;
      this.canvas.hidden = true; this.poster.hidden = false;
      this.drag = this.move = null;
      if (this.addedFocus) this.removeAttribute('tabindex');
    }
    async load() {
      const ctrl = this.pending = new AbortController();
      try {
        const ctx = this.canvas.getContext('webgl2', {alpha:true, antialias:true, powerPreference:'low-power'});
        if (!ctx) return;
        const [engine, bytes] = await Promise.all([
          import(asset('engine.js')),
          fetch(asset('kiwi-v41.glb'), {signal:ctrl.signal}).then(r => {
            if (!r.ok) throw new Error('KiwiFix GLB: '+r.status);
            return r.arrayBuffer();
          })
        ]);
        if (ctrl.signal.aborted) return;
        const T = engine.default;
        const model = (await new T.GLTFLoader().parseAsync(bytes, '')).scene;
        if (ctrl.signal.aborted) { dispose(model); return; }
        const scene = this.scene = new T.Scene();
        scene.add(model); model.updateMatrixWorld(true);
        const bounds = new T.Box3().setFromObject(model,true);
        this.center = bounds.getCenter(new T.Vector3());
        this.size = bounds.getSize(new T.Vector3());
        studio(T, scene, this.center);
        this.camera = new T.OrthographicCamera(-1,1,1,-1,.1,30);
        const renderer = this.renderer = new T.WebGLRenderer({canvas:this.canvas,context:ctx,alpha:true,antialias:true});
        renderer.setClearColor(0,0);
        renderer.outputColorSpace = T.SRGBColorSpace;
        renderer.toneMapping = T.NoToneMapping;
        if (!this.hasAttribute('tabindex')) { this.tabIndex = 0; this.addedFocus = true; }
        this.requestFrame();
      } catch (error) {
        if (!ctrl.signal.aborted) {
          dispose(this.scene); this.scene = null;
          this.renderer?.dispose(); this.renderer = null;
          this.poster.hidden = false;
          this.dispatchEvent(new CustomEvent('kiwi-error', {detail:error}));
        }
      } finally { if (this.pending === ctrl) this.pending = null; }
    }
    requestFrame() {
      if (!this.frame && this.renderer && this.visible) this.frame = requestAnimationFrame(t => this.draw(t));
    }
    draw(now) {
      this.frame = 0;
      const w = this.clientWidth, h = this.clientHeight;
      if (!this.visible || !w || !h || !this.renderer || this.renderer.getContext().isContextLost()) return;
      if (this.move) {
        const m = this.move;
        const p = reduced.matches ? 1 : clamp((now - m.start) / 600, 0, 1);
        const t = p*p*(3-2*p);
        this.yaw = m.a + m.dy*t; this.tilt = m.b + m.dt*t;
        if (p < 1) this.requestFrame(); else this.move = null;
      }
      const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2400000 / (w*h)));
      if (this.widthUsed !== w || this.heightUsed !== h || this.dpr !== dpr) {
        this.renderer.setPixelRatio(dpr); this.renderer.setSize(w,h,false);
        this.widthUsed=w; this.heightUsed=h; this.dpr=dpr;
      }
      const camera=this.camera, y=this.yaw, t=this.tilt, size=this.size;
      const preset=Math.cos(y) >= 0 ? views.logo : views.right;
      const distance=Math.hypot(Math.atan2(Math.sin(y-preset.yaw*rad),Math.cos(y-preset.yaw*rad)), t-preset.tilt*rad);
      const mix=clamp(1-distance/.55,0,1);
      const blend=(a,b)=>a+(b-a)*mix;
      const [tx,ty,tz]=preset.target;
      const cx=blend(this.center.x,tx), cy=blend(this.center.y,ty), cz=blend(this.center.z,tz);
      const sin=Math.sin(y), cos=Math.cos(y), up=Math.sin(t), flat=Math.cos(t);
      const broad=Math.abs(cos)*size.x+Math.abs(sin)*size.z;
      const high=flat*size.y+Math.abs(up)*(Math.abs(sin)*size.x+Math.abs(cos)*size.z);
      const pad=Math.max(high,broad*h/w)/.934;
      const height=blend(pad, Math.max(preset.span*h/w,preset.span/1.5));
      const width=height*w/h;
      Object.assign(camera, {left:-width/2,right:width/2,top:height/2,bottom:-height/2});
      camera.position.set(cx+sin*flat*10,cy+up*10,cz+cos*flat*10);
      camera.lookAt(cx,cy,cz);
      camera.updateProjectionMatrix();
      this.renderer.render(this.scene,camera);
      const first=this.canvas.hidden;
      this.canvas.hidden=false; this.poster.hidden=true;
      if (first) this.dispatchEvent(new CustomEvent('kiwi-ready'));
    }
  }
  customElements.define('kiwi-mascot', KiwiMascot);
})();

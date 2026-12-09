// Visual effects: paint splats, darts, bursts, drips and taunt notes.
import * as THREE from 'three';
import { TX } from './textures.js';

export class FX {
  constructor(scene) {
    this.scene = scene;
    this.items = [];
    this.splats = [];
    this.drips = [];
    const tex = new THREE.CanvasTexture(TX.splat());
    tex.colorSpace = THREE.SRGBColorSpace;
    this.splatTex = tex;
    this.splatGeo = new THREE.PlaneGeometry(1, 1);
    this.dotGeo = new THREE.SphereGeometry(0.07, 6, 5);
    this.dartGeo = new THREE.SphereGeometry(0.1, 10, 8);
    this.dripGeo = new THREE.CircleGeometry(0.13, 10).rotateX(-Math.PI / 2);
    this.splatMats = new Map();
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const g = cv.getContext('2d');
    g.font = 'bold 52px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#ffd60a';
    g.strokeStyle = '#1b1530';
    g.lineWidth = 6;
    g.strokeText('♪', 32, 34);
    g.fillText('♪', 32, 34);
    this.noteTex = new THREE.CanvasTexture(cv);
    this.noteTex.colorSpace = THREE.SRGBColorSpace;
  }

  splatMat(color) {
    if (!this.splatMats.has(color)) {
      this.splatMats.set(color, new THREE.MeshLambertMaterial({
        map: this.splatTex, color, transparent: true, alphaTest: 0.4, depthWrite: false,
        polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
      }));
    }
    return this.splatMats.get(color);
  }

  splat(point, normal, color, size = 0.95) {
    const m = new THREE.Mesh(this.splatGeo, this.splatMat(color));
    const n = normal.clone().normalize();
    m.position.copy(point).addScaledVector(n, 0.015);
    m.lookAt(m.position.clone().add(n));
    m.rotateZ(Math.random() * Math.PI * 2);
    m.scale.setScalar(size * (0.8 + Math.random() * 0.4));
    this.scene.add(m);
    this.splats.push(m);
    if (this.splats.length > 60) this.scene.remove(this.splats.shift());
  }

  burst(point, color, n = 24, speed = 4) {
    const mat = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(this.dotGeo, mat);
      m.position.copy(point);
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.9 + 0.2, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.5 + Math.random()));
      const s = 0.6 + Math.random() * 1.2;
      m.scale.setScalar(s);
      this.scene.add(m);
      let life = 0.9 + Math.random() * 0.4;
      const total = life;
      this.items.push((dt) => {
        life -= dt;
        v.y -= 14 * dt;
        m.position.addScaledVector(v, dt);
        if (m.position.y < 0.05) {
          m.position.y = 0.05;
          v.set(0, 0, 0);
        }
        m.scale.setScalar(s * Math.max(0, life / total));
        if (life <= 0) {
          this.scene.remove(m);
          return false;
        }
        return true;
      });
    }
  }

  dart(from, to, color) {
    const m = new THREE.Mesh(this.dartGeo, new THREE.MeshBasicMaterial({ color }));
    m.position.copy(from);
    this.scene.add(m);
    const dist = from.distanceTo(to);
    const dur = Math.max(0.05, dist / 55);
    let t = 0;
    const a = from.clone();
    const b = to.clone();
    this.items.push((dt) => {
      t += dt;
      const k = Math.min(1, t / dur);
      m.position.lerpVectors(a, b, k);
      m.position.y += Math.sin(k * Math.PI) * dist * 0.02;
      if (k >= 1) {
        this.scene.remove(m);
        m.material.dispose();
        return false;
      }
      return true;
    });
  }

  drip(pos, color) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, depthWrite: false });
    const m = new THREE.Mesh(this.dripGeo, mat);
    m.position.set(pos.x + (Math.random() - 0.5) * 0.4, pos.y + 0.03, pos.z + (Math.random() - 0.5) * 0.4);
    m.scale.setScalar(0.6 + Math.random() * 0.8);
    this.scene.add(m);
    let life = 6;
    this.items.push((dt) => {
      life -= dt;
      mat.opacity = Math.min(0.95, life / 2);
      if (life <= 0) {
        this.scene.remove(m);
        mat.dispose();
        return false;
      }
      return true;
    });
  }

  note(pos) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.noteTex, transparent: true, depthWrite: false }));
    s.position.copy(pos);
    s.scale.setScalar(0.6);
    this.scene.add(s);
    let t = 0;
    const x0 = pos.x;
    this.items.push((dt) => {
      t += dt;
      s.position.y += dt * 1.1;
      s.position.x = x0 + Math.sin(t * 6) * 0.15;
      s.material.opacity = Math.max(0, 1 - t / 1.6);
      if (t > 1.6) {
        this.scene.remove(s);
        s.material.dispose();
        return false;
      }
      return true;
    });
    // expanding ring
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.42, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd60a', transparent: true, depthWrite: false }));
    ring.position.set(pos.x, Math.max(0.05, pos.y - 1.2), pos.z);
    this.scene.add(ring);
    let rt = 0;
    this.items.push((dt) => {
      rt += dt;
      ring.scale.setScalar(1 + rt * 6);
      ring.material.opacity = Math.max(0, 0.8 - rt);
      if (rt > 0.8) {
        this.scene.remove(ring);
        ring.geometry.dispose();
        ring.material.dispose();
        return false;
      }
      return true;
    });
  }

  // A bright flash (Prop Blind stun) that fades out.
  flash(point) {
    this.burst(point, '#ffffff', 40, 7);
    this.burst(point, '#fff3b0', 24, 4);
  }

  clear() {
    for (const s of this.splats) this.scene.remove(s);
    this.splats = [];
  }

  update(dt) {
    this.items = this.items.filter((fn) => fn(dt));
  }
}

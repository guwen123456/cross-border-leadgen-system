(function (global) {
  function lonLatToVec(lon, lat, radius) {
    const phi = (90 - lat) * Math.PI / 180;
    const theta = (lon + 180) * Math.PI / 180;
    return new THREE.Vector3(
      -radius * Math.sin(phi) * Math.cos(theta),
      radius * Math.cos(phi),
      radius * Math.sin(phi) * Math.sin(theta)
    );
  }

  function Globe(canvas) {
    this.canvas = canvas;
    this.entities = [];
    this.markers = [];
    this.selectedId = null;
    this.onSelect = null;
    this.dragging = false;
    this.moved = false;
    this.prev = { x: 0, y: 0 };
    this.yaw = 0.6;
    this.pitch = 0.25;
    this.distance = 3.35;
    this._init();
  }

  Globe.prototype._init = function () {
    const width = this.canvas.clientWidth || 800;
    const height = this.canvas.clientHeight || 560;
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
    this.group = new THREE.Group();
    this.scene.add(this.group);

    const earth = new THREE.Mesh(
      new THREE.SphereGeometry(1, 64, 64),
      new THREE.MeshPhongMaterial({
        color: 0x0b141c,
        emissive: 0x071018,
        shininess: 8,
        transparent: true,
        opacity: 0.96,
      })
    );
    this.group.add(earth);

    const atmosphere = new THREE.Mesh(
      new THREE.SphereGeometry(1.035, 48, 48),
      new THREE.MeshBasicMaterial({
        color: 0x6fb7c4,
        transparent: true,
        opacity: 0.07,
        side: THREE.BackSide,
      })
    );
    this.group.add(atmosphere);

    const grid = new THREE.LineSegments(
      new THREE.WireframeGeometry(new THREE.SphereGeometry(1.002, 24, 16)),
      new THREE.LineBasicMaterial({ color: 0x2a4250, transparent: true, opacity: 0.28 })
    );
    this.group.add(grid);

    this.scene.add(new THREE.AmbientLight(0x9fb4c4, 0.55));
    const key = new THREE.DirectionalLight(0xd7efe8, 0.9);
    key.position.set(4, 2, 3);
    this.scene.add(key);

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this._bind();
    this._loadCountries();
    this._resize();
    this._tick();
    const self = this;
    window.addEventListener("resize", function () { self._resize(); });
    if (window.ResizeObserver) {
      new ResizeObserver(function () { self._resize(); }).observe(this.canvas);
    }
  };

  Globe.prototype._bind = function () {
    const self = this;
    this.canvas.addEventListener("pointerdown", function (ev) {
      self.dragging = true;
      self.moved = false;
      self.prev = { x: ev.clientX, y: ev.clientY };
    });
    window.addEventListener("pointerup", function (ev) {
      if (self.dragging && !self.moved) self._pick(ev);
      self.dragging = false;
    });
    window.addEventListener("pointermove", function (ev) {
      if (!self.dragging) return;
      const dx = ev.clientX - self.prev.x;
      const dy = ev.clientY - self.prev.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) self.moved = true;
      self.yaw += dx * 0.005;
      self.pitch = Math.max(-1.1, Math.min(1.1, self.pitch + dy * 0.005));
      self.prev = { x: ev.clientX, y: ev.clientY };
    });
    this.canvas.addEventListener("wheel", function (ev) {
      ev.preventDefault();
      self.distance = Math.max(2.1, Math.min(5.2, self.distance + ev.deltaY * 0.002));
    }, { passive: false });
  };

  Globe.prototype._loadCountries = function () {
    const self = this;
    fetch("/vendor/countries.geojson")
      .then(function (r) { return r.json(); })
      .then(function (geo) { self._drawCountries(geo); })
      .catch(function () {});
  };

  Globe.prototype._drawCountries = function (geo) {
    const positions = [];
    const features = geo.features || [];
    for (let i = 0; i < features.length; i++) {
      const geom = features[i].geometry;
      if (!geom) continue;
      const polygons = geom.type === "Polygon" ? [geom.coordinates] : geom.coordinates;
      for (let p = 0; p < polygons.length; p++) {
        const ring = polygons[p][0] || [];
        for (let j = 0; j < ring.length - 1; j++) {
          const a = lonLatToVec(ring[j][0], ring[j][1], 1.004);
          const b = lonLatToVec(ring[j + 1][0], ring[j + 1][1], 1.004);
          positions.push(a.x, a.y, a.z, b.x, b.y, b.z);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    const lines = new THREE.LineSegments(
      geometry,
      new THREE.LineBasicMaterial({ color: 0x6f8b97, transparent: true, opacity: 0.55 })
    );
    this.group.add(lines);
  };

  function spreadEntities(entities) {
    const groups = {};
    (entities || []).forEach(function (entity) {
      if (entity.lat == null || entity.lng == null) return;
      const key = entity.lat.toFixed(3) + "," + entity.lng.toFixed(3);
      if (!groups[key]) groups[key] = [];
      groups[key].push(entity);
    });
    const placed = [];
    Object.keys(groups).forEach(function (key) {
      const group = groups[key].slice().sort(function (a, b) {
        return String(a.id).localeCompare(String(b.id));
      });
      group.forEach(function (entity, index) {
        const copy = {};
        Object.keys(entity).forEach(function (field) { copy[field] = entity[field]; });
        copy.displayLat = entity.lat;
        copy.displayLng = entity.lng;
        if (group.length > 1) {
          const radius = Math.min(3.2, 0.7 + Math.sqrt(group.length) * 0.42);
          const angle = (Math.PI * 2 * index) / group.length;
          const latScale = Math.max(0.35, Math.cos(entity.lat * Math.PI / 180));
          copy.displayLat = entity.lat + Math.cos(angle) * radius;
          copy.displayLng = entity.lng + Math.sin(angle) * radius / latScale;
          copy.displaySpread = true;
        }
        placed.push(copy);
      });
    });
    return placed;
  }

  Globe.prototype.setEntities = function (entities) {
    const self = this;
    this.entities = entities || [];
    this.markers.forEach(function (marker) { self.group.remove(marker); });
    this.markers = [];
    const placed = spreadEntities(this.entities);
    let lonSum = 0;
    let latSum = 0;
    placed.forEach(function (entity) {
      const color = entity.kind === "public_buyer" ? 0xd7b56d : 0x7fd0c8;
      const marker = new THREE.Mesh(
        new THREE.SphereGeometry(entity.kind === "public_buyer" ? 0.016 : 0.013, 12, 12),
        new THREE.MeshBasicMaterial({ color: color })
      );
      const pos = lonLatToVec(entity.displayLng, entity.displayLat, 1.02);
      marker.position.copy(pos);
      marker.userData = entity;
      self.group.add(marker);
      self.markers.push(marker);
      lonSum += entity.lng;
      latSum += entity.lat;
    });
    if (placed.length && !this._oriented) {
      const meanLon = lonSum / placed.length;
      const meanLat = latSum / placed.length;
      this.yaw = -(meanLon + 90) * Math.PI / 180;
      this.pitch = Math.max(-0.45, Math.min(0.45, meanLat * Math.PI / 180 * 0.35));
      this._oriented = true;
    }
  };

  Globe.prototype.select = function (id) {
    this.selectedId = id;
    this.markers.forEach(function (marker) {
      const active = marker.userData.id === id;
      marker.scale.setScalar(active ? 1.8 : 1);
    });
  };

  Globe.prototype._pick = function (ev) {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.markers);
    if (hits.length && this.onSelect) {
      this.onSelect(hits[0].object.userData);
    }
  };

  Globe.prototype._resize = function () {
    const width = this.canvas.clientWidth || 800;
    const height = this.canvas.clientHeight || 560;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  };

  Globe.prototype._tick = function () {
    const self = this;
    if (!this.dragging) this.yaw += 0.00025;
    this.group.rotation.y = this.yaw;
    this.group.rotation.x = this.pitch;
    this.camera.position.set(0, 0, this.distance);
    this.camera.lookAt(0, 0, 0);
    this.renderer.render(this.scene, this.camera);
    requestAnimationFrame(function () { self._tick(); });
  };

  global.IntelGlobe = Globe;
})(window);

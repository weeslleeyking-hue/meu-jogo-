/* ===== v36: cura basica com o fluxo vivo da foto do dono (verde vivo +
   dourado, notas, cruzes e coracoes), revelado do violino ate o aliado na
   METADE da velocidade antiga (chega devagar; a cura em si nao atrasa).
   ===== v29: efeitos oficiais do Sereno (sprite sheets do pacote do dono) =====
   Portal espiral roxo no violino (idle/cura), fluxo verde/dourado ate o aliado
   + simbolos +++ / coracoes (cura). Especial: a MESMA espiral do violino
   cresce e sobe ate virar a espiral grande (roxa + anel verde) acima da
   cabeca, e os ate 4 fluxos de cura saem dela; no fim ela encolhe e volta
   pro violino. Confete + overlay (vitoria) e notas cinzentas com o
   portal enfraquecendo (derrota). Artes originais em assets/sereno-fx/*.png
   (sheets do pacote; fundo branco dos JPG convertido pra alfa, sem redesenho).
   O bundle chama window.__serenoFxAttach(three, root, team) ao montar o heroi
   e window.__serenoFxTurn(unit, target, allies) no inicio do turno de cura. */
(function () {
  'use strict';
  var SHEETS = {
    portal:   { url: 'assets/sereno-fx/portal.webp',        cols: 6, rows: 10, frames: 60, fps: 16.7 },
    combinado:{ url: 'assets/sereno-fx/combinado.webp',     cols: 6, rows: 7,  frames: 42, fps: 11.9 },
    fluxo:    { url: 'assets/sereno-fx/fluxo.webp',         cols: 6, rows: 6,  frames: 36, fps: 12 },
    fluxoVivo:{ url: 'assets/sereno-fx/fluxo-vivo-v36.webp', cols: 1, rows: 1, frames: 1, fps: 1 },
    simbolos: { url: 'assets/sereno-fx/simbolos.webp',      cols: 6, rows: 6,  frames: 36, fps: 12 },
    confete:  { url: 'assets/sereno-fx/confete.webp',       cols: 6, rows: 7,  frames: 42, fps: 11.9 },
    vitoria:  { url: 'assets/sereno-fx/vitoria.webp',       cols: 6, rows: 7,  frames: 42, fps: 11.9 },
    notas:    { url: 'assets/sereno-fx/notas_derrota.webp', cols: 6, rows: 7,  frames: 42, fps: 8 },
    notaRoxa: { url: 'assets/sereno-fx/nota_roxa.webp',     cols: 1, rows: 1,  frames: 1,  fps: 1 },
    notaDourada:{ url: 'assets/sereno-fx/nota_dourada.webp',cols: 1, rows: 1,  frames: 1,  fps: 1 },
    notaRoxa2:{ url: 'assets/sereno-fx/nota_roxa2.webp',    cols: 1, rows: 1,  frames: 1,  fps: 1 }
  };
  var texCache = {};   // nome -> Promise<Texture base>
  var turnByTeam = {}; // team -> {target, allies, at}

  window.__serenoFxTurn = function (unit, target, allies) {
    try {
      turnByTeam[unit.team] = {
        at: performance.now(),
        target: target ? { x: target.homeX, z: target.homeZ } : null,
        allies: (allies || [])
          .filter(function (a) { return a.uid !== unit.uid; })
          .slice(0, 4)
          .map(function (a) { return { x: a.homeX, z: a.homeZ }; })
      };
    } catch (e) { /* efeito nunca quebra a batalha */ }
  };

  function loadTexture(THREE, name) {
    if (texCache[name]) return texCache[name];
    var def = SHEETS[name];
    texCache[name] = fetch(def.url)
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); })
      .then(function (blob) { return createImageBitmap(blob); })
      .then(function (bmp) {
        var tex = new THREE.Texture(bmp);
        tex.colorSpace = 'srgb';
        tex.flipY = false; // sheets ja virados na conversao
        tex.anisotropy = 4;
        tex.needsUpdate = true;
        return tex;
      })
      .catch(function (err) {
        console.warn('[Sereno FX] sheet "' + name + '" nao carregou:', err);
        return null;
      });
    return texCache[name];
  }

  window.__serenoFxAttach = function (THREE, root, team) {
    var group = new THREE.Group();
    group.renderOrder = 2;
    root.add(group);
    var planes = [];
    var time = 0;
    var disposed = false;

    function makePlane(sheetName, w, h, x, y, z, order) {
      var def = SHEETS[sheetName];
      var mat = new THREE.MeshBasicMaterial({
        color: 0x000000, transparent: true, opacity: 0, depthWrite: false, depthTest: true, alphaTest: 0.01, side: 2, toneMapped: false
      });
      var mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
      mesh.position.set(x, y, z);
      mesh.scale.set(w, h, 1);
      mesh.renderOrder = order || 2;
      mesh.visible = false;
      mesh.frustumCulled = false;
      group.add(mesh);
      var entry = { mesh: mesh, mat: mat, def: def, tex: null, baseW: w, baseH: h };
      loadTexture(THREE, sheetName).then(function (base) {
        if (!base || disposed) return;
        var tex = base.clone();
        tex.repeat.set(1 / def.cols, 1 / def.rows);
        tex.needsUpdate = true;
        entry.tex = tex;
        mat.map = tex; mat.color.setHex(0xffffff);
        mat.needsUpdate = true;
      });
      planes.push(entry);
      return entry;
    }

    function setFrame(entry, frame) {
      if (!entry.tex) return;
      var def = entry.def;
      var f = Math.max(0, Math.min(def.frames - 1, Math.floor(frame)));
      var col = f % def.cols;
      var row = Math.floor(f / def.cols);
      entry.tex.offset.set(col / def.cols, 1 - (row + 1) / def.rows);
    }
    function loopFrame(entry, t) {
      return (t * entry.def.fps) % entry.def.frames;
    }
    function show(entry, frame, opacity, scaleMul) {
      entry.mesh.visible = opacity > 0.01;
      if (!entry.mesh.visible) return;
      setFrame(entry, frame);
      entry.mat.opacity = Math.max(0, Math.min(1, opacity));
      var s = scaleMul || 1;
      entry.mesh.scale.set(entry.baseW * s, entry.baseH * s, 1);
    }
    function hide(entry) { entry.mesh.visible = false; entry.mat.opacity = 0; }

    // Portal sobre o violino (peito, lado do instrumento), sempre pra camera.
    var portal = makePlane('portal', 1.35, 1.35, 0.28, 1.3, 0.3, 3);
    var combinado = makePlane('combinado', 2.9, 1.18, 0, 2.14, 0.06, 3);
    var confete = makePlane('confete', 2.7, 2.7, 0, 1.25, 0, 4);
    var vitoria = makePlane('vitoria', 2.55, 2.55, 0, 1.2, 0, 3);
    var notas = makePlane('notas', 2.4, 2.4, 0, 1.15, 0, 3);
    var fluxos = [], simbolos = [];
    var fluxoVivo = makePlane('fluxoVivo', 1.6, 0.59, 0, 1.15, 0, 2);
    // Ancora do portal: osso/prop do violino no GLB oficial (acompanha o idle).
    var violino = null, violinoMesh = null, headBone = null;
    root.traverse(function (n) {
      if (!violino && n.name === 'Sereno_Violino') violino = n;
      if (!violinoMesh && n.name === 'Sereno_Violino_Mesh') violinoMesh = n;
      if (!headBone && n.name === 'mixamorig:Head') headBone = n;
    });
    // Centro da cabeca em coords locais do root (o centro dos bounds do
    // modelo inclui violino/arco e desloca a espiral pro lado).
    var headCenter = null;
    function measureHeadCenter() {
      if (!headBone) return null;
      root.updateMatrixWorld(true);
      var v = portal.mesh.position.clone();
      headBone.getWorldPosition(v);
      root.worldToLocal(v);
      if (!headCenter) headCenter = { x: v.x, y: v.y, z: v.z };
      else {
        headCenter.x += (v.x - headCenter.x) * 0.35;
        headCenter.y += (v.y - headCenter.y) * 0.35;
        headCenter.z += (v.z - headCenter.z) * 0.35;
      }
      return headCenter;
    }
    var notasIdle = [];
    var notaSheets = ['notaRoxa', 'notaDourada', 'notaRoxa2', 'notaDourada', 'notaRoxa'];
    for (var ni = 0; ni < notaSheets.length; ni++) {
      notasIdle.push(makePlane(notaSheets[ni], 1.15, 1.15, 0, 1.3, 0.35, 4));
    }
    function anchorPortal() {
      if (!violino) return;
      root.updateMatrixWorld(true);
      var v = portal.mesh.position.clone();
      // Centro real do violino: bounds da malha no bind pose levados pelo osso
      // (a origem do osso Sereno_Violino fica perto do chao, nao no instrumento).
      var sk = violinoMesh && violinoMesh.skeleton;
      if (sk && violinoMesh.geometry) {
        if (!violinoMesh.geometry.boundingBox) violinoMesh.geometry.computeBoundingBox();
        violinoMesh.geometry.boundingBox.getCenter(v);
        var bi = sk.bones.indexOf(violino);
        if (bi >= 0 && sk.boneInverses[bi]) v.applyMatrix4(sk.boneInverses[bi]);
        v.applyMatrix4(violino.matrixWorld);
      } else {
        violino.getWorldPosition(v);
      }
      root.worldToLocal(v);
      portal.mesh.position.set(v.x, v.y, v.z + 0.16);
    }
    function showNotasIdle(op) {
      var px = portal.mesh.position.x, py = portal.mesh.position.y, pz = portal.mesh.position.z;
      var dir = px >= 0 ? 1 : -1;
      for (var i = 0; i < notasIdle.length; i++) {
        var ph = ((time / 2.6) + i / notasIdle.length) % 1;
        var e = notasIdle[i];
        e.mesh.position.set(
          px + dir * (0.08 + ph * 0.34) + Math.sin(ph * 6.28 + i * 1.7) * 0.07,
          py + 0.05 + ph * 0.95,
          pz + 0.05
        );
        e.mesh.rotation.z = Math.sin(ph * 6.28 + i) * 0.18;
        show(e, 0, Math.sin(Math.PI * ph) * 0.95 * op, 0.8 + ph * 0.45);
      }
    }
    function hideNotasIdle() { notasIdle.forEach(hide); }
    for (var i = 0; i < 4; i++) {
      fluxos.push(makePlane('fluxo', 1.6, 1.0, 0, 1.15, 0, 2));
      simbolos.push(makePlane('simbolos', 1.9, 1.9, 0, 1.05, 0, 4));
    }

    // ox/oy (opcional): origem do fluxo em coords locais do Sereno.
    // Sem origem = cura basica (sai do corpo/violino, como antes).
    // Com origem = especial (sai da espiral grande acima da cabeca).
    function placeFluxo(entry, tx, tz, opacity, ox, oy) {
      var dz = tz - root.position.z;
      if (ox == null) {
        var dx0 = tx - root.position.x;
        var dist0 = Math.hypot(dx0, dz);
        var w0 = Math.max(1.25, dist0 * 1.3);
        entry.baseW = w0; entry.baseH = Math.min(2.0, w0 * 0.625);
        entry.mesh.position.set(dx0 * 0.52, 1.16, dz * 0.5 + 0.05);
        // Tela: X do mundo = X da tela; Z (fundo) sobe um pouco na tela.
        var ang0 = Math.atan2(-dz * 0.42, Math.abs(dx0) || 0.001);
        entry.mesh.rotation.z = dx0 < 0 ? -ang0 : ang0;
        show(entry, loopFrame(entry, time), opacity, dx0 < 0 ? -1 : 1);
        if (dx0 < 0) entry.mesh.scale.x = -Math.abs(entry.mesh.scale.x);
        return;
      }
      var dx = (tx - root.position.x) - ox;
      var dy = 1.05 - oy; // destino: altura do peito do aliado
      var w = Math.max(1.35, Math.hypot(dx, dy) * 1.22);
      entry.baseW = w; entry.baseH = Math.min(2.1, w * 0.625);
      entry.mesh.position.set(ox + dx * 0.5, oy + dy * 0.5, dz * 0.5 + 0.08);
      var ang = Math.atan2(dy - dz * 0.3, Math.abs(dx) || 0.001);
      ang = Math.max(-1.15, Math.min(1.15, ang));
      entry.mesh.rotation.z = dx < 0 ? -ang : ang;
      show(entry, loopFrame(entry, time), opacity, dx < 0 ? -1 : 1);
      if (dx < 0) entry.mesh.scale.x = -Math.abs(entry.mesh.scale.x);
    }
    // Fluxo vivo da cura BASICA (foto do dono): a espiral roxa da foto fica
    // sobre o portal do violino e o rio verde/dourado se REVELA devagar ate
    // explodir no aliado (reveal 0->1 na metade da velocidade antiga).
    function placeFluxoVivo(entry, tx, tz, opacity, reveal) {
      var px = portal.mesh.position.x, py = portal.mesh.position.y;
      var dx = (tx - root.position.x) - px;
      var dz = tz - root.position.z;
      var dy = (1.08 - py) - dz * 0.3; // peito do aliado, fundo sobe na tela
      var dist = Math.max(0.6, Math.hypot(dx, dy));
      // Na foto a espiral esta em ~7% da largura e a explosao em ~88%:
      // largura total = dist/0.81 pra cada ponta cair no seu lugar.
      var w = Math.max(2.1, dist / 0.81);
      var h = Math.max(0.78, w * 0.367);
      entry.baseW = w; entry.baseH = h;
      var dirx = dx / dist, diry = dy / dist;
      var fullCx = px + dirx * w * 0.43, fullCy = py + diry * w * 0.43;
      var r = Math.max(0.001, Math.min(1, reveal));
      entry.mesh.position.set(
        fullCx - dirx * (1 - r) * w * 0.5,
        fullCy - diry * (1 - r) * w * 0.5,
        dz * 0.5 + 0.1
      );
      var ang = Math.atan2(dy, Math.abs(dx) || 0.001);
      ang = Math.max(-1.05, Math.min(1.05, ang));
      entry.mesh.rotation.z = (dx < 0 ? -ang : ang) + Math.sin(time * 2.4) * 0.018;
      show(entry, 0, opacity, 1);
      // So a fatia ja revelada da foto aparece, sem esticar: largura e
      // repeat.x crescem juntos a partir da espiral do violino.
      if (entry.tex) entry.tex.repeat.set(r, 1);
      entry.mesh.scale.set((dx < 0 ? -1 : 1) * w * r, h * (1 + Math.sin(time * 3.1) * 0.045), 1);
    }
    function smooth(a, b, x) {
      var t = Math.max(0, Math.min(1, (x - a) / Math.max(0.001, b - a)));
      return t * t * (3 - 2 * t);
    }
    function placeSimbolos(entry, tx, tz, opacity) {
      entry.mesh.position.set(tx - root.position.x, 1.02, tz - root.position.z + 0.12);
      show(entry, loopFrame(entry, time), opacity, 1);
    }
    function fade(p, a, b, c, d) {
      if (p < a || p > d) return 0;
      if (p < b) return (p - a) / Math.max(0.001, b - a);
      if (p > c) return 1 - (p - c) / Math.max(0.001, d - c);
      return 1;
    }

    return {
      update: function (dt, key, progress, opacity, animState, isBattle, isDead, animProgress) {
        time += dt;
        var op = opacity == null ? 1 : opacity;
        if (isDead || animState === 'dead' || op <= 0.02) {
          planes.forEach(hide);
          return;
        }
        anchorPortal();
        var p = Math.max(0, Math.min(1, animState === 'violin' && animProgress != null ? animProgress : progress || 0));
        var turn = isBattle ? turnByTeam[team] : null;
        if (turn && performance.now() - turn.at > 30000) turn = null;

        if (key === 'basic') {
          var grow = 1 + 0.38 * Math.sin(Math.PI * Math.min(1, p * 1.12));
          show(portal, loopFrame(portal, time), 0.98 * op, grow);
          showNotasIdle(op);
          hide(combinado); hide(confete); hide(vitoria); hide(notas);
          hide(fluxos[0]);
          if (turn && turn.target) {
            // Antes o fluxo abria de 0.06 a 0.30 do turno; agora revela de
            // 0.04 a 0.52 (metade da velocidade) e so entao explode no aliado.
            var reveal = smooth(0.04, 0.52, p);
            placeFluxoVivo(fluxoVivo, turn.target.x, turn.target.z, fade(p, 0.04, 0.16, 0.84, 0.99) * op, reveal);
            placeSimbolos(simbolos[0], turn.target.x, turn.target.z, fade(p, 0.44, 0.62, 0.86, 1) * op);
          } else { hide(fluxoVivo); hide(simbolos[0]); }
          for (var i = 1; i < 4; i++) { hide(fluxos[i]); hide(simbolos[i]); }
        } else if (key === 'special') {
          hide(fluxoVivo);
          hide(confete); hide(vitoria); hide(notas);
          // A espiral do violino CRESCE e SOBE ate acima da cabeca (k: 0->1),
          // vira a espiral grande roxa com anel verde (combinado, no mesmo
          // centro, crossfade curto = transformacao, nunca duas espirais),
          // segura curando, e no fim encolhe e volta pro violino (k: 1->0).
          var vx = portal.mesh.position.x;
          var vy = portal.mesh.position.y;
          var vz = portal.mesh.position.z;
          var k = smooth(0.02, 0.34, p) * (1 - smooth(0.8, 0.99, p));
          // Espiral grande CENTRALIZADA no eixo da cabeca/corpo dele.
          var hc = measureHeadCenter();
          var topX = hc ? hc.x : 0;
          var topY = hc ? Math.max(2.02, Math.min(2.3, hc.y + 0.62)) : 2.14;
          var topZ = hc ? hc.z + 0.1 : 0.12;
          var sx = vx + (topX - vx) * k;
          var sy = vy + (topY - vy) * k;
          var sz = vz + (topZ - vz) * k;
          portal.mesh.position.set(sx, sy, sz);
          var morph = smooth(0.55, 0.95, k); // 0 = espiral do violino, 1 = espiral grande
          show(portal, loopFrame(portal, time), 0.98 * (1 - morph) * op, 1);
          // Cresce e achata virando o disco grande sobre a cabeca.
          portal.mesh.scale.set(portal.baseW * (1 + 1.3 * k), portal.baseH * (1 + 0.55 * k), 1);
          combinado.mesh.position.set(topX, topY, topZ - 0.06);
          // Frames centrais do sheet = disco totalmente aberto girando.
          show(combinado, 12 + ((time * combinado.def.fps) % 18), morph * op, 1 + 0.06 * Math.sin(time * 5));
          // Notinhas acompanham a subida e somem quando a espiral abre.
          if (k < 0.65) showNotasIdle(op * (1 - k / 0.65)); else hideNotasIdle();
          var allies = turn ? turn.allies : [];
          for (var j = 0; j < 4; j++) {
            if (allies[j]) {
              // Fluxos saem DA espiral grande (sx, sy) ate cada aliado.
              placeFluxo(fluxos[j], allies[j].x, allies[j].z,
                fade(p, 0.3 + j * 0.05, 0.52 + j * 0.05, 0.82, 0.95) * op, sx, sy);
              placeSimbolos(simbolos[j], allies[j].x, allies[j].z, fade(p, 0.5, 0.68, 0.86, 1) * op);
            } else { hide(fluxos[j]); hide(simbolos[j]); }
          }
        } else if (key === 'victory') {
          hide(fluxoVivo);
          hideNotasIdle();
          hide(portal); hide(combinado); hide(notas);
          show(vitoria, loopFrame(vitoria, time), 0.96 * op, 1);
          show(confete, loopFrame(confete, time), 0.95 * op, 1);
          fluxos.forEach(hide); simbolos.forEach(hide);
        } else if (key === 'defeat') {
          hide(fluxoVivo);
          hideNotasIdle();
          hide(combinado); hide(confete); hide(vitoria);
          fluxos.forEach(hide); simbolos.forEach(hide);
          var shrink = Math.max(0.22, 1 - p * 0.78);
          show(portal, loopFrame(portal, time * (1 - p * 0.6)), (0.95 - p * 0.7) * op, shrink);
          show(notas, Math.min(notas.def.frames - 1, p * notas.def.frames * 1.15), Math.min(1, p * 2.2) * op, 1);
        } else {
          // idle / taunt / hit / esperando turno: portal no violino + notas subindo
          show(portal, loopFrame(portal, time), 0.92 * op, 1);
          showNotasIdle(op);
          hide(combinado); hide(confete); hide(vitoria); hide(notas);
          hide(fluxoVivo);
          fluxos.forEach(hide); simbolos.forEach(hide);
        }
      },
      reset: function () {
        planes.forEach(hide);
      },
      dispose: function () {
        disposed = true;
        planes.forEach(function (e) {
          e.mesh.geometry.dispose();
          if (e.tex) e.tex.dispose();
          e.mat.dispose();
        });
        if (group.parent) group.parent.remove(group);
      }
    };
  };
})();

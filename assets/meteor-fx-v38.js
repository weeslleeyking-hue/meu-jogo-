/* ===== v38: meteoro novo girando na queda + cacos no impacto =====
   v37: meteoro novo do dono + alvo vermelho no chao.
   O meteoro antigo do GLB (pedra + cauda) e o anel de impacto gigante
   saem de cena: o anel ORIN_MeteorNImpact tinha a geometria deslocada do
   centro e a animacao escalava 3.2x a partir da origem, entao o centro
   fugia e o anel virava o circulo laranja gigante que tomava a arena.
   No lugar entram as artes que o dono mandou, recortadas das fotos:
   - meteoro-novo-v37.webp: pedra escura rachada com lava e rastro longo
     de chama, seguindo a posicao/tempo de queda de cada meteoro do GLB
     (regras intactas: 1 por inimigo vivo, dano so no impacto, teto 40%).
   - alvo-vermelho-v37.webp: circulos vermelhos concentricos deitados no
     chao sob cada alvo, marcando onde o meteoro vai cair; some no impacto.
   Os cacos do GLB quebram no impacto no tamanho original (v38).
   O bundle chama window.__meteorFxFrame(...) a cada frame em que a
   animacao de meteoros esta rodando. */
(function () {
  'use strict';
  var METEOR_URL = 'assets/meteoro-novo-v37.webp';
  var TARGET_URL = 'assets/alvo-vermelho-v37.webp';
  var METEOR_W = 2.15;   // largura do sprite (pedra + rastro) em unidades do mundo
  var TARGET_D = 1.18;   // diametro do alvo no chao (menor que o anel da base: 1.46)
  // Centro da pedra dentro da foto recortada (fracao da largura/altura).
  var ROCK_CX = 0.26, ROCK_CY = 0.68;

  var texState = { meteor: null, target: null, meteorReady: false, targetReady: false };
  var casters = new Map(); // raiz do GLB do Anciao -> estado dos sprites

  function loadTexture(THREE, url, key) {
    if (texState[key]) return;
    var img = new Image();
    img.onload = function () {
      try {
        var tex = new THREE.Texture(img);
        tex.colorSpace = 'srgb';
        tex.anisotropy = 4;
        tex.needsUpdate = true;
        texState[key] = tex;
        texState[key + 'Ready'] = true;
        casters.forEach(function (st) { applyTextures(st); });
      } catch (e) { /* efeito nunca quebra a batalha */ }
    };
    img.onerror = function () {
      console.warn('[Meteoro FX] textura nao carregou:', url);
    };
    img.src = url;
    texState[key] = 'loading';
  }

  function makePlane(THREE, group, order) {
    var mat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0,
      depthWrite: false, depthTest: true, alphaTest: 0.01,
      side: 2, toneMapped: false
    });
    var mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    mesh.renderOrder = order;
    mesh.visible = false;
    mesh.frustumCulled = false;
    group.add(mesh);
    return { mesh: mesh, mat: mat };
  }

  function applyTextures(st) {
    if (texState.meteorReady) {
      st.meteors.forEach(function (p) { p.mat.map = texState.meteor; p.mat.needsUpdate = true; });
    }
    if (texState.targetReady) {
      st.targets.forEach(function (p) { p.mat.map = texState.target; p.mat.needsUpdate = true; });
    }
  }

  function getState(THREE, rootGlb) {
    var st = casters.get(rootGlb);
    if (st) return st;
    var group = new THREE.Group();
    st = {
      group: group, meteors: [], targets: [],
      done: [false, false, false, false, false],
      lastFrame: 0, tmp: new THREE.Vector3()
    };
    for (var i = 0; i < 5; i++) {
      st.targets.push(makePlane(THREE, group, 6));
      st.meteors.push(makePlane(THREE, group, 24));
    }
    applyTextures(st);
    casters.set(rootGlb, st);
    return st;
  }

  function hideAll(st) {
    st.meteors.forEach(function (p) { p.mesh.visible = false; p.mat.opacity = 0; });
    st.targets.forEach(function (p) { p.mesh.visible = false; p.mat.opacity = 0; });
  }

  // Se a animacao parar (fim do especial, morte, troca de round), os
  // sprites somem sozinhos em vez de ficarem congelados na arena.
  setInterval(function () {
    var now = performance.now();
    casters.forEach(function (st) {
      if (st.lastFrame && now - st.lastFrame > 220) hideAll(st);
    });
  }, 120);

  window.__meteorFxFrame = function (THREE, rootGlb, nodes, team, aim) {
    try {
      loadTexture(THREE, METEOR_URL, 'meteor');
      loadTexture(THREE, TARGET_URL, 'target');
      var st = getState(THREE, rootGlb);
      var now = performance.now();
      var t = now / 1000;

      // Grupo no espaco do mundo (topo da cena), pra sprite ficar de frente
      // pra camera e o alvo deitado no chao, sem herdar a rotacao do mago.
      var scene = rootGlb;
      while (scene.parent) scene = scene.parent;
      if (st.group.parent !== scene) scene.add(st.group);

      var byName = {};
      for (var n = 0; n < nodes.length; n++) byName[nodes[n].node.name] = nodes[n].node;

      // Nova conjuracao: limpa os impactos da anterior.
      var rock1 = byName['ORIN_Meteor1'];
      var shard1 = byName['ORIN_Meteor1Shard1'];
      if (now - st.lastFrame > 500 ||
          (st.done[0] && rock1 && rock1.scale.x > 0.02 && shard1 && shard1.scale.x <= 0.02)) {
        st.done = [false, false, false, false, false];
      }
      st.lastFrame = now;

      var debugMeteors = [], debugTargets = [], debugSpin = [];
      for (var i = 0; i < 5; i++) {
        var idx = i + 1;
        var rock = byName['ORIN_Meteor' + idx];
        var tail = byName['ORIN_Meteor' + idx + 'Tail'];
        var shard = byName['ORIN_Meteor' + idx + 'Shard1'];
        var pos = aim && aim[i];
        var falling = !!(rock && rock.scale.x > 0.02);
        if (shard && shard.scale.x > 0.02) st.done[i] = true;

        // Pedra/cauda do GLB somem quando a foto nova ja carregou
        // (antes disso o meteoro antigo aparece, nunca fica sem meteoro).
        if (texState.meteorReady) {
          if (rock) rock.visible = false;
          if (tail) tail.visible = false;
        }

        // Alvo vermelho no chao sob o personagem, ate o impacto.
        var tp = st.targets[i];
        var showTarget = !!(pos && texState.targetReady && !st.done[i]);
        tp.mesh.visible = showTarget;
        debugTargets.push(showTarget);
        if (showTarget) {
          var pulse = falling
            ? 1 + 0.05 * Math.sin(t * 11)
            : 1 + 0.03 * Math.sin(t * 5 + i * 1.3);
          var d = TARGET_D * pulse;
          tp.mesh.position.set(pos.x, 0.045, pos.z);
          tp.mesh.rotation.set(-Math.PI / 2, 0, t * 0.35 + i);
          tp.mesh.scale.set(d, d, 1);
          tp.mat.opacity = falling ? 0.98 : 0.9 + 0.08 * Math.sin(t * 5 + i * 1.3);
        } else {
          tp.mat.opacity = 0;
        }

        // Meteoro novo seguindo a queda do GLB (mesmo tempo e destino).
        var mp = st.meteors[i];
        var showMeteor = !!(pos && falling && texState.meteorReady && !st.done[i]);
        mp.mesh.visible = showMeteor;
        debugMeteors.push(showMeteor);
        if (showMeteor) {
          rock.getWorldPosition(st.tmp);
          var grow = 0.62 + 0.38 * Math.min(1, rock.scale.x);
          var w = METEOR_W * grow;
          var h = w * 0.997;
          // Cai GIRANDO, como o meteoro 3D antigo: rotacao continua do
          // sprite em torno do centro da pedra (o deslocamento da pedra
          // dentro da foto gira junto, entao a pedra segue na trajetoria
          // da queda e o rastro de chama gira com ela).
          var spin = -(t * 6.5 + i * 1.9);
          var ox = (0.5 - ROCK_CX) * w, oy = (ROCK_CY - 0.5) * h;
          var cosS = Math.cos(spin), sinS = Math.sin(spin);
          var rockOffX = -ox * cosS + oy * sinS;
          var rockOffY = -ox * sinS - oy * cosS;
          mp.mesh.position.set(
            st.tmp.x - rockOffX,
            st.tmp.y - rockOffY * Math.cos(0.55),
            st.tmp.z + 0.25 + rockOffY * Math.sin(0.55)
          );
          // Inclinado pra camera (que olha a arena de cima), pra foto do
          // meteoro nao ficar achatada na tela; z = giro da queda.
          mp.mesh.rotation.set(-0.55, 0, spin);
          debugSpin.push(spin);
          mp.mesh.scale.set(w, h, 1);
          mp.mat.opacity = Math.min(1, rock.scale.x * 2.4);
        } else {
          mp.mat.opacity = 0;
        }
      }
      window.__meteorFxDebug = {
        team: team, at: now, meteors: debugMeteors, targets: debugTargets,
        done: st.done.slice(), spin: debugSpin
      };
    } catch (e) { /* efeito nunca quebra a batalha */ }
  };
})();

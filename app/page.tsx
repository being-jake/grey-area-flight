"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

type GameMode = "ready" | "playing" | "over";

type Gate = {
  group: THREE.Group;
  gapY: number;
  gapSize: number;
  scored: boolean;
};

const VERDICTS = [
  "surprisingly employable",
  "alive in the grey area",
  "too nuanced for fintech",
  "cleared by the tribunal",
  "promoted to group admin",
];

const OPINIONS = [
  ["ship it", "needs context"],
  ["genius", "absolute slop"],
  ["safe", "interesting"],
  ["founder mode", "go to bed"],
  ["real jake", "sassier jake"],
  ["yes", "ah here now"],
];

const JUDGES = ["eoin", "mr. tom", "cian", "mark", "the gc"];

function makeTextSprite(text: string, background: string, foreground = "#132b2d") {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = background;
  ctx.beginPath();
  ctx.roundRect(8, 8, 496, 144, 42);
  ctx.fill();
  ctx.fillStyle = foreground;
  ctx.font = "700 44px Arial";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 256, 83, 450);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }),
  );
  sprite.scale.set(2.45, 0.76, 1);
  return sprite;
}

function disposeObject(object: THREE.Object3D, disposeMeshMaterials = true) {
  object.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry.dispose();
      if (disposeMeshMaterials) {
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        materials.forEach((material) => material.dispose());
      }
    }
    if (child instanceof THREE.Sprite) {
      child.material.map?.dispose();
      child.material.dispose();
    }
  });
}

export default function Home() {
  const mountRef = useRef<HTMLDivElement>(null);
  const modeRef = useRef<GameMode>("ready");
  const actionRef = useRef<() => void>(() => {});
  const [mode, setMode] = useState<GameMode>("ready");
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [judge, setJudge] = useState("the gc");
  const [verdict, setVerdict] = useState("awaiting judgment");

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x102d30, 0.035);

    const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 100);
    camera.position.set(0, 0, 10);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xfff3d6, 0x123b3b, 2.2));
    const keyLight = new THREE.DirectionalLight(0xffd49a, 3.2);
    keyLight.position.set(-4, 8, 8);
    keyLight.castShadow = true;
    scene.add(keyLight);
    const coralLight = new THREE.PointLight(0xff745f, 13, 20);
    coralLight.position.set(5, -2, 5);
    scene.add(coralLight);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(50, 18, 24, 8),
      new THREE.MeshStandardMaterial({
        color: 0x163b3b,
        roughness: 0.92,
        metalness: 0.05,
        wireframe: true,
        transparent: true,
        opacity: 0.18,
      }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, -4.35, -1.5);
    scene.add(floor);

    const starGeometry = new THREE.BufferGeometry();
    const starPositions = new Float32Array(240 * 3);
    for (let i = 0; i < 240; i += 1) {
      starPositions[i * 3] = (Math.random() - 0.5) * 28;
      starPositions[i * 3 + 1] = (Math.random() - 0.5) * 12;
      starPositions[i * 3 + 2] = -2 - Math.random() * 8;
    }
    starGeometry.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
    const stars = new THREE.Points(
      starGeometry,
      new THREE.PointsMaterial({ color: 0xffe9bd, size: 0.045, transparent: true, opacity: 0.7 }),
    );
    scene.add(stars);

    const bird = new THREE.Group();
    bird.position.set(-2.6, 0, 0);
    scene.add(bird);

    const body = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 28, 20),
      new THREE.MeshStandardMaterial({ color: 0xff765f, roughness: 0.48 }),
    );
    body.scale.set(1.15, 0.92, 0.9);
    body.castShadow = true;
    bird.add(body);

    const face = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 22, 16),
      new THREE.MeshStandardMaterial({ color: 0xffedc9, roughness: 0.7 }),
    );
    face.position.set(0.28, 0.1, 0.16);
    bird.add(face);

    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.07, 16, 10),
      new THREE.MeshStandardMaterial({ color: 0x132b2d }),
    );
    eye.position.set(0.47, 0.18, 0.38);
    bird.add(eye);

    const wing = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.72, 3),
      new THREE.MeshStandardMaterial({ color: 0xffc969, roughness: 0.62, side: THREE.DoubleSide }),
    );
    wing.position.set(-0.28, -0.04, 0.28);
    wing.rotation.set(0.4, 0.1, -1.05);
    bird.add(wing);

    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.38, 0.025, 10, 40),
      new THREE.MeshBasicMaterial({ color: 0xffe7a6 }),
    );
    halo.position.set(0, 0.62, 0);
    halo.rotation.x = Math.PI / 2.5;
    bird.add(halo);

    const trailMaterial = new THREE.MeshBasicMaterial({ color: 0x6bd6bb, transparent: true });
    const trail = Array.from({ length: 6 }, (_, index) => {
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), trailMaterial.clone());
      dot.position.set(-0.65 - index * 0.19, 0, -0.1);
      (dot.material as THREE.MeshBasicMaterial).opacity = 0.58 - index * 0.075;
      bird.add(dot);
      return dot;
    });

    let gates: Gate[] = [];
    let velocity = 0;
    let elapsedSinceGate = 0;
    let currentScore = 0;
    let lastTime = performance.now();
    let animationId = 0;
    let flapPulse = 0;

    const gateMaterial = new THREE.MeshStandardMaterial({
      color: 0xf3e8ca,
      roughness: 0.78,
      metalness: 0.03,
    });
    const gateEdgeMaterial = new THREE.MeshStandardMaterial({
      color: 0x57c7ae,
      roughness: 0.55,
      emissive: 0x123d37,
      emissiveIntensity: 0.4,
    });

    const createGate = (x: number) => {
      const gapSize = Math.max(1.82, 2.62 - currentScore * 0.025);
      const gapY = (Math.random() - 0.5) * 3.8;
      const group = new THREE.Group();
      group.position.x = x;
      const columnHeight = 6;
      const geometry = new THREE.BoxGeometry(0.88, columnHeight, 0.9, 2, 3, 2);
      const capGeometry = new THREE.BoxGeometry(1.15, 0.25, 1.12);

      const bottom = new THREE.Mesh(geometry, gateMaterial);
      bottom.position.y = gapY - gapSize / 2 - columnHeight / 2;
      bottom.castShadow = true;
      bottom.receiveShadow = true;
      group.add(bottom);
      const bottomCap = new THREE.Mesh(capGeometry, gateEdgeMaterial);
      bottomCap.position.y = gapY - gapSize / 2;
      group.add(bottomCap);

      const top = new THREE.Mesh(geometry, gateMaterial);
      top.position.y = gapY + gapSize / 2 + columnHeight / 2;
      top.castShadow = true;
      top.receiveShadow = true;
      group.add(top);
      const topCap = new THREE.Mesh(capGeometry, gateEdgeMaterial);
      topCap.position.y = gapY + gapSize / 2;
      group.add(topCap);

      const pair = OPINIONS[Math.floor(Math.random() * OPINIONS.length)];
      const upperLabel = makeTextSprite(pair[0], "#ffeac4");
      upperLabel.position.set(0, gapY + gapSize / 2 + 0.55, 0.75);
      upperLabel.scale.multiplyScalar(0.62);
      group.add(upperLabel);
      const lowerLabel = makeTextSprite(pair[1], "#ff806a");
      lowerLabel.position.set(0, gapY - gapSize / 2 - 0.55, 0.75);
      lowerLabel.scale.multiplyScalar(0.62);
      group.add(lowerLabel);

      scene.add(group);
      gates.push({ group, gapY, gapSize, scored: false });
    };

    const clearGates = () => {
      gates.forEach(({ group }) => {
        scene.remove(group);
        disposeObject(group, false);
      });
      gates = [];
    };

    const updateVerdict = (value: number) => {
      if (value === 0) return "asked for nuance, immediately hit a wall";
      if (value < 4) return "promising, but alarmingly certain";
      if (value < 9) return "capable of holding two thoughts at once";
      if (value < 16) return "dangerously employable";
      return VERDICTS[value % VERDICTS.length];
    };

    const endGame = () => {
      if (modeRef.current !== "playing") return;
      modeRef.current = "over";
      setMode("over");
      setJudge(JUDGES[Math.floor(Math.random() * JUDGES.length)]);
      setVerdict(updateVerdict(currentScore));
      const best = Math.max(currentScore, Number(localStorage.getItem("grey-flight-best") || 0));
      localStorage.setItem("grey-flight-best", String(best));
      setHighScore(best);
    };

    const startGame = () => {
      clearGates();
      currentScore = 0;
      setScore(0);
      velocity = 3.35;
      bird.position.y = 0;
      bird.rotation.z = 0;
      elapsedSinceGate = 0.65;
      createGate(6.7);
      modeRef.current = "playing";
      setMode("playing");
      setVerdict("awaiting judgment");
    };

    const act = () => {
      if (modeRef.current === "playing") {
        velocity = Math.min(velocity + 3.25, 4.1);
        flapPulse = 1;
      } else {
        startGame();
      }
    };
    actionRef.current = act;

    const onKeyDown = (event: KeyboardEvent) => {
      if (["Space", "ArrowUp", "KeyW"].includes(event.code)) {
        event.preventDefault();
        act();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    const resize = () => {
      const width = mount.clientWidth;
      const height = mount.clientHeight;
      renderer.setSize(width, height, false);
      camera.aspect = width / Math.max(height, 1);
      camera.updateProjectionMatrix();
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(mount);
    resize();

    setHighScore(Number(localStorage.getItem("grey-flight-best") || 0));

    const animate = (now: number) => {
      const delta = Math.min((now - lastTime) / 1000, 0.033);
      lastTime = now;
      const t = now / 1000;
      stars.rotation.z = Math.sin(t * 0.05) * 0.03;
      stars.position.x = ((t * -0.08) % 1.8);
      floor.position.x = ((t * -0.8) % 2.1);
      halo.rotation.z = t * 0.55;
      flapPulse = Math.max(0, flapPulse - delta * 5.5);
      wing.rotation.y = Math.sin(t * 13) * 0.28 + flapPulse * 0.7;
      trail.forEach((dot, index) => {
        dot.position.y = Math.sin(t * 6 - index * 0.75) * 0.045;
      });

      if (modeRef.current === "playing") {
        velocity -= 6.65 * delta;
        bird.position.y += velocity * delta;
        bird.rotation.z = THREE.MathUtils.lerp(bird.rotation.z, THREE.MathUtils.clamp(velocity * 0.12, -0.52, 0.42), 0.12);
        elapsedSinceGate += delta;

        const speed = 2.7 + Math.min(currentScore * 0.055, 1.25);
        if (elapsedSinceGate > Math.max(1.38, 1.82 - currentScore * 0.014)) {
          createGate(7.4);
          elapsedSinceGate = 0;
        }

        gates.forEach((gate) => {
          gate.group.position.x -= speed * delta;
          gate.group.rotation.y = Math.sin(t * 0.7 + gate.gapY) * 0.025;

          if (!gate.scored && gate.group.position.x < bird.position.x) {
            gate.scored = true;
            currentScore += 1;
            setScore(currentScore);
          }

          const closeInX = Math.abs(gate.group.position.x - bird.position.x) < 0.68;
          const outsideGap =
            bird.position.y + 0.3 > gate.gapY + gate.gapSize / 2 ||
            bird.position.y - 0.3 < gate.gapY - gate.gapSize / 2;
          if (closeInX && outsideGap) endGame();
        });

        const expired = gates.filter((gate) => gate.group.position.x < -8);
        expired.forEach(({ group }) => {
          scene.remove(group);
          disposeObject(group, false);
        });
        gates = gates.filter((gate) => gate.group.position.x >= -8);

        if (bird.position.y < -4.15 || bird.position.y > 4.55) endGame();
      } else if (modeRef.current === "ready") {
        bird.position.y = Math.sin(t * 2.2) * 0.18;
        bird.rotation.z = Math.sin(t * 1.8) * 0.04;
      }

      renderer.render(scene, camera);
      animationId = requestAnimationFrame(animate);
    };
    animationId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener("keydown", onKeyDown);
      resizeObserver.disconnect();
      clearGates();
      disposeObject(bird);
      starGeometry.dispose();
      (stars.material as THREE.Material).dispose();
      floor.geometry.dispose();
      (floor.material as THREE.Material).dispose();
      gateMaterial.dispose();
      gateEdgeMaterial.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  const primaryLabel = mode === "over" ? "appeal verdict" : "enter the grey area";

  return (
    <main className="game-page">
      <div
        className="game-stage"
        ref={mountRef}
        onPointerDown={() => actionRef.current()}
        role="application"
        aria-label="grey area flight, a three dimensional flappy game"
      />

      <header className="topbar">
        <div className="wordmark" aria-label="grey area flight">
          <span className="wordmark-dot" />
          grey area flight
        </div>
        <div className="top-note">a tiny crisis by jake</div>
      </header>

      <section className="hud" aria-live="polite">
        <div>
          <span className="hud-label">nuance</span>
          <strong>{score.toString().padStart(2, "0")}</strong>
        </div>
        <div>
          <span className="hud-label">best</span>
          <strong>{highScore.toString().padStart(2, "0")}</strong>
        </div>
      </section>

      {mode !== "playing" && (
        <section className={`panel ${mode === "over" ? "panel-over" : ""}`} onPointerDown={(event) => event.stopPropagation()}>
          <p className="eyebrow">three.js / one deeply avoidable bird</p>
          {mode === "ready" ? (
            <>
              <h1>fly between<br />two bad takes.</h1>
              <p className="intro">
                you are a small jake-shaped thought. the group chat has built a corridor of binary opinions.
                survive by finding the grey area.
              </p>
            </>
          ) : (
            <>
              <p className="judged-by">judgment delivered by {judge}</p>
              <h1 className="verdict">{verdict}.</h1>
              <p className="intro">you collected {score} nuance before becoming content.</p>
            </>
          )}
          <button className="play-button" type="button" onClick={() => actionRef.current()}>
            {primaryLabel}<span aria-hidden="true">↗</span>
          </button>
          <p className="controls">tap anywhere · space · ↑ · w</p>
        </section>
      )}

      <aside className="ticker" aria-hidden="true">
        <span>certainty is a collision hazard</span>
        <span>pass the phone</span>
        <span>do not hit the discourse</span>
      </aside>

      <footer>
        <span>made for #vim ft jake</span>
        <span>no birds were given aws credentials</span>
      </footer>
    </main>
  );
}

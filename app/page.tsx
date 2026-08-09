"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { challengeUrl, cleanHandle, dailyCourse, dayNumber, parseChallenge, utcDay } from "./game-core.js";

type GameMode = "ready" | "playing" | "over";
type ScoreRow = { handle: string; score: number };
type Challenge = { day: string; target: number; by: string } | null;
type Gate = { group: THREE.Group; gapY: number; gapSize: number; scored: boolean; wobble: number };

const API_ORIGIN = "https://ky2qcvgswap6oxznmo55qmt42q0dimhm.lambda-url.eu-west-1.on.aws";
const OPINIONS = [
  ["ship it", "needs context"], ["genius", "absolute slop"], ["safe", "interesting"],
  ["founder mode", "go to bed"], ["real jake", "sassier jake"], ["yes", "ah here now"],
];
const JUDGES = ["eoin", "mr. tom", "cian", "mark", "the gc"];

function initialDay() {
  if (typeof window === "undefined") return utcDay();
  return parseChallenge(window.location.search)?.day ?? utcDay();
}

function initialHandle() {
  if (typeof window === "undefined") return "anonymous";
  return cleanHandle(localStorage.getItem("grey-flight-handle") || "anonymous");
}

function initialChallenge() {
  if (typeof window === "undefined") return null;
  return parseChallenge(window.location.search);
}

function makeTextSprite(text: string, background: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = background;
  ctx.beginPath();
  ctx.roundRect(8, 8, 496, 144, 42);
  ctx.fill();
  ctx.fillStyle = "#132b2d";
  ctx.font = "700 44px Arial";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 256, 83, 450);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }));
  sprite.scale.set(2.45, 0.76, 1);
  return sprite;
}

function disposeObject(object: THREE.Object3D, disposeMeshMaterials = true) {
  object.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry.dispose();
      if (disposeMeshMaterials) (Array.isArray(child.material) ? child.material : [child.material]).forEach((item) => item.dispose());
    }
    if (child instanceof THREE.Sprite) {
      child.material.map?.dispose();
      child.material.dispose();
    }
  });
}

function tone(kind: "flap" | "point" | "crash") {
  const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextClass) return;
  const context = new AudioContextClass();
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = kind === "crash" ? "sawtooth" : "sine";
  oscillator.frequency.setValueAtTime(kind === "flap" ? 280 : kind === "point" ? 620 : 130, context.currentTime);
  oscillator.frequency.exponentialRampToValueAtTime(kind === "crash" ? 55 : kind === "point" ? 880 : 420, context.currentTime + 0.09);
  gain.gain.setValueAtTime(0.055, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + (kind === "crash" ? 0.18 : 0.1));
  oscillator.connect(gain).connect(context.destination);
  oscillator.start();
  oscillator.stop(context.currentTime + 0.2);
  oscillator.addEventListener("ended", () => context.close(), { once: true });
}

export default function Home() {
  const mountRef = useRef<HTMLDivElement>(null);
  const modeRef = useRef<GameMode>("ready");
  const actionRef = useRef<() => void>(() => {});
  const scoreSubmitRef = useRef<(score: number) => void>(() => {});
  const handleRef = useRef("anonymous");
  const [mode, setMode] = useState<GameMode>("ready");
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [judge, setJudge] = useState("the gc");
  const [verdict, setVerdict] = useState("awaiting judgment");
  const [day] = useState(initialDay);
  const [challenge] = useState<Challenge>(initialChallenge);
  const [handle, setHandle] = useState(initialHandle);
  const [scores, setScores] = useState<ScoreRow[]>([]);
  const [boardStatus, setBoardStatus] = useState("loading the gc");
  const [shareStatus, setShareStatus] = useState("");

  const apiOrigin = API_ORIGIN || (typeof window !== "undefined" && window.location.hostname.endsWith("chatgpt.site") ? window.location.origin : "");

  const loadScores = useCallback(async () => {
    if (!apiOrigin) {
      setBoardStatus("shared board is syncing");
      return;
    }
    try {
      const response = await fetch(`${apiOrigin}/api/scores?day=${encodeURIComponent(day)}`, { cache: "no-store" });
      if (!response.ok) throw new Error("scoreboard unavailable");
      const data = await response.json() as { scores?: ScoreRow[] };
      setScores(data.scores ?? []);
      setBoardStatus((data.scores?.length ?? 0) ? "today’s gc" : "first flight gets the crown");
    } catch {
      setBoardStatus("board is having a lie-down");
    }
  }, [apiOrigin, day]);

  useEffect(() => {
    const timer = window.setTimeout(loadScores, 0);
    return () => window.clearTimeout(timer);
  }, [loadScores]);

  useEffect(() => { handleRef.current = handle; }, [handle]);

  const saveHandle = (value: string) => {
    const cleaned = cleanHandle(value);
    setHandle(cleaned);
    handleRef.current = cleaned;
    localStorage.setItem("grey-flight-handle", cleaned);
  };

  const editHandle = (value: string) => {
    setHandle(value.replace(/[^a-zA-Z0-9 _.-]/g, "").slice(0, 18));
  };

  const submitScore = useCallback(async (newScore: number) => {
    if (!apiOrigin) return;
    let playerId = localStorage.getItem("grey-flight-player");
    if (!playerId) {
      playerId = crypto.randomUUID();
      localStorage.setItem("grey-flight-player", playerId);
    }
    try {
      const response = await fetch(`${apiOrigin}/api/scores`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ day, playerId, handle: handleRef.current, score: newScore }),
      });
      if (response.ok) {
        const data = await response.json() as { scores?: ScoreRow[] };
        setScores(data.scores ?? []);
        setBoardStatus("today’s gc");
      }
    } catch {
      setBoardStatus("score saved locally; gc missed it");
    }
  }, [apiOrigin, day]);

  useEffect(() => { scoreSubmitRef.current = submitScore; }, [submitScore]);

  const shareChallenge = async () => {
    const url = challengeUrl(window.location.origin, day, score, handle);
    const text = `beat ${handle}'s ${score} nuance on daily flight #${dayNumber(day)}`;
    try {
      if (navigator.share) await navigator.share({ title: "grey area flight", text, url });
      else await navigator.clipboard.writeText(`${text} ${url}`);
      setShareStatus(navigator.share ? "challenge sent" : "challenge copied");
    } catch {
      setShareStatus("share escaped the grey area");
    }
  };

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const course = dailyCourse(day);
    let courseIndex = 0;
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

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(50, 18, 24, 8), new THREE.MeshStandardMaterial({
      color: 0x163b3b, roughness: 0.92, metalness: 0.05, wireframe: true, transparent: true, opacity: 0.18,
    }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, -4.35, -1.5);
    scene.add(floor);

    const random = (() => {
      const values = course.flatMap((item) => [item.gapY / 3.8 + 0.5, item.wobble / (Math.PI * 2)]);
      let index = 0;
      return () => values[index++ % values.length];
    })();
    const starGeometry = new THREE.BufferGeometry();
    const starPositions = new Float32Array(240 * 3);
    for (let index = 0; index < 240; index += 1) {
      starPositions[index * 3] = (random() - 0.5) * 28;
      starPositions[index * 3 + 1] = (random() - 0.5) * 12;
      starPositions[index * 3 + 2] = -2 - random() * 8;
    }
    starGeometry.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
    const stars = new THREE.Points(starGeometry, new THREE.PointsMaterial({ color: 0xffe9bd, size: 0.045, transparent: true, opacity: 0.7 }));
    scene.add(stars);

    const bird = new THREE.Group();
    bird.position.set(-2.6, 0, 0);
    scene.add(bird);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 28, 20), new THREE.MeshStandardMaterial({ color: 0xff765f, roughness: 0.48 }));
    body.scale.set(1.15, 0.92, 0.9);
    body.castShadow = true;
    bird.add(body);
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.28, 22, 16), new THREE.MeshStandardMaterial({ color: 0xffedc9, roughness: 0.7 }));
    face.position.set(0.28, 0.1, 0.16);
    bird.add(face);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 10), new THREE.MeshStandardMaterial({ color: 0x132b2d }));
    eye.position.set(0.47, 0.18, 0.38);
    bird.add(eye);
    const wing = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.72, 3), new THREE.MeshStandardMaterial({ color: 0xffc969, roughness: 0.62, side: THREE.DoubleSide }));
    wing.position.set(-0.28, -0.04, 0.28);
    wing.rotation.set(0.4, 0.1, -1.05);
    bird.add(wing);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.025, 10, 40), new THREE.MeshBasicMaterial({ color: 0xffe7a6 }));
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
    const gateMaterial = new THREE.MeshStandardMaterial({ color: 0xf3e8ca, roughness: 0.78, metalness: 0.03 });
    const gateEdgeMaterial = new THREE.MeshStandardMaterial({ color: 0x57c7ae, roughness: 0.55, emissive: 0x123d37, emissiveIntensity: 0.4 });

    const createGate = (x: number) => {
      const pattern = course[courseIndex % course.length];
      courseIndex += 1;
      const gapSize = Math.max(1.82, 2.62 - currentScore * 0.025);
      const group = new THREE.Group();
      group.position.x = x;
      const geometry = new THREE.BoxGeometry(0.88, 6, 0.9, 2, 3, 2);
      const capGeometry = new THREE.BoxGeometry(1.15, 0.25, 1.12);
      const bottom = new THREE.Mesh(geometry, gateMaterial);
      bottom.position.y = pattern.gapY - gapSize / 2 - 3;
      bottom.castShadow = true;
      group.add(bottom);
      const bottomCap = new THREE.Mesh(capGeometry, gateEdgeMaterial);
      bottomCap.position.y = pattern.gapY - gapSize / 2;
      group.add(bottomCap);
      const top = new THREE.Mesh(geometry, gateMaterial);
      top.position.y = pattern.gapY + gapSize / 2 + 3;
      top.castShadow = true;
      group.add(top);
      const topCap = new THREE.Mesh(capGeometry, gateEdgeMaterial);
      topCap.position.y = pattern.gapY + gapSize / 2;
      group.add(topCap);
      const pair = OPINIONS[pattern.opinionIndex];
      const upper = makeTextSprite(pair[0], "#ffeac4");
      upper.position.set(0, pattern.gapY + gapSize / 2 + 0.55, 0.75);
      upper.scale.multiplyScalar(0.62);
      group.add(upper);
      const lower = makeTextSprite(pair[1], "#ff806a");
      lower.position.set(0, pattern.gapY - gapSize / 2 - 0.55, 0.75);
      lower.scale.multiplyScalar(0.62);
      group.add(lower);
      scene.add(group);
      gates.push({ group, gapY: pattern.gapY, gapSize, scored: false, wobble: pattern.wobble });
    };

    const clearGates = () => {
      gates.forEach(({ group }) => { scene.remove(group); disposeObject(group, false); });
      gates = [];
    };
    const verdictFor = (value: number) => value === 0 ? "asked for nuance, immediately hit a wall" : value < 4 ? "promising, but alarmingly certain" : value < 9 ? "capable of holding two thoughts at once" : value < 16 ? "dangerously employable" : "cleared by the tribunal";
    const endGame = () => {
      if (modeRef.current !== "playing") return;
      modeRef.current = "over";
      setMode("over");
      tone("crash");
      navigator.vibrate?.(80);
      const pattern = course[Math.max(0, courseIndex - 1) % course.length];
      setJudge(JUDGES[pattern.judgeIndex]);
      setVerdict(verdictFor(currentScore));
      const best = Math.max(currentScore, Number(localStorage.getItem(`grey-flight-best:${day}`) || 0));
      localStorage.setItem(`grey-flight-best:${day}`, String(best));
      setHighScore(best);
      scoreSubmitRef.current(currentScore);
    };
    const startGame = () => {
      clearGates();
      courseIndex = 0;
      currentScore = 0;
      setScore(0);
      setShareStatus("");
      velocity = 3.35;
      bird.position.y = 0;
      bird.rotation.z = 0;
      elapsedSinceGate = 0.65;
      createGate(6.7);
      modeRef.current = "playing";
      setMode("playing");
    };
    const act = () => {
      if (modeRef.current === "playing") {
        velocity = Math.min(velocity + 3.25, 4.1);
        flapPulse = 1;
        tone("flap");
      } else startGame();
    };
    actionRef.current = act;
    const onKeyDown = (event: KeyboardEvent) => {
      if (["Space", "ArrowUp", "KeyW"].includes(event.code)) { event.preventDefault(); act(); }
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
    setHighScore(Number(localStorage.getItem(`grey-flight-best:${day}`) || 0));

    const animate = (now: number) => {
      const delta = Math.min((now - lastTime) / 1000, 0.033);
      lastTime = now;
      const time = now / 1000;
      stars.rotation.z = Math.sin(time * 0.05) * 0.03;
      stars.position.x = (time * -0.08) % 1.8;
      floor.position.x = (time * -0.8) % 2.1;
      halo.rotation.z = time * 0.55;
      flapPulse = Math.max(0, flapPulse - delta * 5.5);
      wing.rotation.y = Math.sin(time * 13) * 0.28 + flapPulse * 0.7;
      trail.forEach((dot, index) => { dot.position.y = Math.sin(time * 6 - index * 0.75) * 0.045; });
      if (modeRef.current === "playing") {
        velocity -= 6.65 * delta;
        bird.position.y += velocity * delta;
        bird.rotation.z = THREE.MathUtils.lerp(bird.rotation.z, THREE.MathUtils.clamp(velocity * 0.12, -0.52, 0.42), 0.12);
        elapsedSinceGate += delta;
        const speed = 2.7 + Math.min(currentScore * 0.055, 1.25);
        if (elapsedSinceGate > Math.max(1.38, 1.82 - currentScore * 0.014)) { createGate(7.4); elapsedSinceGate = 0; }
        gates.forEach((gate) => {
          gate.group.position.x -= speed * delta;
          gate.group.rotation.y = Math.sin(time * 0.7 + gate.wobble) * 0.025;
          if (!gate.scored && gate.group.position.x < bird.position.x) {
            gate.scored = true;
            currentScore += 1;
            setScore(currentScore);
            tone("point");
          }
          const closeInX = Math.abs(gate.group.position.x - bird.position.x) < 0.68;
          const outsideGap = bird.position.y + 0.3 > gate.gapY + gate.gapSize / 2 || bird.position.y - 0.3 < gate.gapY - gate.gapSize / 2;
          if (closeInX && outsideGap) endGame();
        });
        gates.filter((gate) => gate.group.position.x < -8).forEach(({ group }) => { scene.remove(group); disposeObject(group, false); });
        gates = gates.filter((gate) => gate.group.position.x >= -8);
        if (bird.position.y < -4.15 || bird.position.y > 4.55) endGame();
      } else if (modeRef.current === "ready") {
        bird.position.y = Math.sin(time * 2.2) * 0.18;
        bird.rotation.z = Math.sin(time * 1.8) * 0.04;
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
  }, [day]);

  return (
    <main className="game-page">
      <div className="game-stage" ref={mountRef} onPointerDown={() => actionRef.current()} role="application" aria-label="grey area flight, a three dimensional flappy game" />
      <header className="topbar">
        <div className="wordmark"><span className="wordmark-dot" />grey area flight</div>
        <div className="top-note">daily flight #{dayNumber(day)} · same chaos for everyone</div>
      </header>
      <section className="hud" aria-live="polite">
        <div><span className="hud-label">nuance</span><strong>{String(score).padStart(2, "0")}</strong></div>
        <div><span className="hud-label">daily best</span><strong>{String(highScore).padStart(2, "0")}</strong></div>
      </section>
      {challenge && mode !== "playing" && (
        <div className="challenge-ribbon">{challenge.by} says beat {challenge.target} · same course, no excuses</div>
      )}
      {mode !== "playing" && (
        <section className={`panel ${mode === "over" ? "panel-over" : ""}`} onPointerDown={(event) => event.stopPropagation()}>
          <div className="panel-copy">
            <p className="eyebrow">daily flight #{dayNumber(day)} · {day}</p>
            {mode === "ready" ? (
              <><h1>fly between<br />two bad takes.</h1><p className="intro">everyone gets the same corridor today. survive the discourse, take the crown, then send the exact pain to someone else.</p></>
            ) : (
              <><p className="judged-by">judgment delivered by {judge}</p><h1 className="verdict">{verdict}.</h1><p className="intro">{score} nuance collected. {challenge ? (score > challenge.target ? `you beat ${challenge.by}. deeply irritating.` : `${challenge.by} remains smug by ${challenge.target - score}.`) : "now make it somebody else’s problem."}</p></>
            )}
            <label className="handle-field">flying as<input value={handle === "anonymous" ? "" : handle} placeholder="anonymous" maxLength={18} onChange={(event) => editHandle(event.target.value)} onBlur={(event) => saveHandle(event.target.value)} /></label>
            <button className="play-button" type="button" onClick={() => actionRef.current()}>{mode === "over" ? "appeal verdict" : "enter the grey area"}<span aria-hidden="true">↗</span></button>
            {mode === "over" && <button className="share-button" type="button" onClick={shareChallenge}>challenge the gc<span>{shareStatus || "copy link"}</span></button>}
            <p className="controls">tap anywhere · space · ↑ · w</p>
          </div>
          <aside className="scoreboard">
            <div className="scoreboard-title"><span>{boardStatus}</span><button type="button" onClick={loadScores} aria-label="refresh scores">↻</button></div>
            <ol>
              {scores.length ? scores.map((row, index) => <li key={`${row.handle}-${index}`}><span><b>{index + 1}</b>{row.handle}</span><strong>{row.score}</strong></li>) : <li className="empty-score">nobody has embarrassed themselves yet</li>}
            </ol>
          </aside>
        </section>
      )}
      <aside className="ticker" aria-hidden="true"><span>same course, different excuses</span><span>certainty is a collision hazard</span><span>send the pain onwards</span></aside>
      <footer><span>made for #vim ft jake</span><span>one daily course · shared leaderboard · no birds with aws creds</span></footer>
    </main>
  );
}

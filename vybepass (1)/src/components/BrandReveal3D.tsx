import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

interface BrandReveal3DProps {
  onEnter: () => void;
}

const _pointerTarget = new THREE.Vector2(0, 0);
const _dummy = new THREE.Object3D();

export function BrandReveal3D({ onEnter }: BrandReveal3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (reducedMotion) return;
    const mount = containerRef.current;
    if (!mount) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setContextLost(true);
      return;
    }

    const width = mount.clientWidth || window.innerWidth;
    const height = mount.clientHeight || window.innerHeight;
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#FFF6E8');
    scene.fog = new THREE.FogExp2('#FFF6E8', 0.042);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0.25, 7.2);

    // Three-point warm cream & cherry studio lighting rig
    const keyLight = new THREE.DirectionalLight(0xfff8ee, 2.35);
    keyLight.position.set(4.5, 5.5, 5.0);
    keyLight.castShadow = !isSoftwareGl;
    scene.add(keyLight);

    const fillLight = new THREE.HemisphereLight(0xfffbf5, 0xead2b5, 1.35);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xb5122a, 2.5);
    rimLight.position.set(-4.5, -1.5, -4.2);
    scene.add(rimLight);

    const cursorSpot = new THREE.PointLight(0xcf1b36, 2.0, 12);
    cursorSpot.position.set(0, 0.5, 4.2);
    scene.add(cursorSpot);

    // Composite Procedural VYBEPASS 3D Crest (6 distinct sculpted parts)
    const crestGroup = new THREE.Group();
    scene.add(crestGroup);

    // Part 1: Outer beveled hexagonal shield frame in deep burgundy lacquer
    const outerShape = new THREE.Shape();
    const radius = 1.75;
    for (let i = 0; i < 6; i++) {
      const angle = (i * Math.PI) / 3 - Math.PI / 6;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (i === 0) outerShape.moveTo(x, y);
      else outerShape.lineTo(x, y);
    }
    outerShape.closePath();

    const innerHole = new THREE.Path();
    const innerR = 1.38;
    for (let i = 0; i < 6; i++) {
      const angle = (i * Math.PI) / 3 - Math.PI / 6;
      const x = Math.cos(angle) * innerR;
      const y = Math.sin(angle) * innerR;
      if (i === 0) innerHole.moveTo(x, y);
      else innerHole.lineTo(x, y);
    }
    innerHole.closePath();
    outerShape.holes.push(innerHole);

    const shieldGeo = new THREE.ExtrudeGeometry(outerShape, {
      depth: 0.22,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      bevelSegments: 4,
    });
    shieldGeo.center();
    const burgundyMetal = new THREE.MeshPhysicalMaterial({
      color: 0x5c0c1b,
      metalness: 0.84,
      roughness: 0.22,
      clearcoat: 0.92,
      clearcoatRoughness: 0.12,
    });
    const shieldMesh = new THREE.Mesh(shieldGeo, burgundyMetal);
    crestGroup.add(shieldMesh);

    // Part 2: Sculpted 3D "V" monogram prism in rich brushed cherry red
    const vShape = new THREE.Shape();
    vShape.moveTo(-0.82, 0.72);
    vShape.lineTo(-0.42, 0.72);
    vShape.lineTo(0.0, -0.34);
    vShape.lineTo(0.42, 0.72);
    vShape.lineTo(0.82, 0.72);
    vShape.lineTo(0.18, -0.82);
    vShape.lineTo(-0.18, -0.82);
    vShape.closePath();

    const vGeo = new THREE.ExtrudeGeometry(vShape, {
      depth: 0.34,
      bevelEnabled: true,
      bevelThickness: 0.055,
      bevelSize: 0.045,
      bevelSegments: 4,
    });
    vGeo.center();
    const cherryMetal = new THREE.MeshPhysicalMaterial({
      color: 0xb5122a,
      metalness: 0.86,
      roughness: 0.14,
      emissive: 0x4b0714,
      emissiveIntensity: 0.24,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      anisotropy: 0.7,
    });
    const vMesh = new THREE.Mesh(vGeo, cherryMetal);
    vMesh.position.z = 0.08;
    crestGroup.add(vMesh);

    // Part 3: Inner optical cream quartz backing prism
    const coreGeo = new THREE.OctahedronGeometry(0.44, 0);
    const crystalMat = new THREE.MeshPhysicalMaterial({
      color: 0xfff3e0,
      metalness: 0.06,
      roughness: 0.06,
      transmission: isSoftwareGl ? 0 : 0.88,
      transparent: true,
      opacity: isSoftwareGl ? 0.48 : 1,
      ior: 1.62,
      thickness: 1.2,
      clearcoat: 1.0,
    });
    const coreMesh = new THREE.Mesh(coreGeo, crystalMat);
    coreMesh.position.set(0, 0.42, -0.18);
    crestGroup.add(coreMesh);

    // Part 4 & 5: Dual orbital precision rings (pearl cream & deep burgundy)
    const ringGeo = new THREE.TorusGeometry(2.35, 0.018, 16, 96);
    const pearlCreamMetal = new THREE.MeshStandardMaterial({
      color: 0xf4dfc2,
      metalness: 0.9,
      roughness: 0.18,
      emissive: 0x780d24,
      emissiveIntensity: 0.08,
    });
    const ringA = new THREE.Mesh(ringGeo, pearlCreamMetal);
    ringA.rotation.x = Math.PI * 0.38;
    ringA.rotation.y = Math.PI * 0.12;
    crestGroup.add(ringA);

    const ringB = new THREE.Mesh(ringGeo, burgundyMetal);
    ringB.scale.setScalar(1.12);
    ringB.rotation.x = -Math.PI * 0.32;
    ringB.rotation.y = -Math.PI * 0.18;
    crestGroup.add(ringB);

    // Part 6: Ground contact reflection disc
    const discGeo = new THREE.CircleGeometry(2.6, 48);
    const discMat = new THREE.MeshStandardMaterial({
      color: 0xf4dec4,
      metalness: 0.4,
      roughness: 0.42,
      transparent: true,
      opacity: 0.45,
    });
    const floorDisc = new THREE.Mesh(discGeo, discMat);
    floorDisc.rotation.x = -Math.PI / 2;
    floorDisc.position.y = -2.15;
    scene.add(floorDisc);

    // Instanced ambient cherry motes
    const particleCount = 120;
    const pGeo = new THREE.OctahedronGeometry(0.032, 0);
    const pMat = new THREE.MeshStandardMaterial({
      color: 0xb5122a,
      emissive: 0x780d24,
      emissiveIntensity: 0.45,
      roughness: 0.22,
    });
    const particles = new THREE.InstancedMesh(pGeo, pMat, particleCount);
    const pSeeds = Array.from({ length: particleCount }, (_, i) => ({
      radius: 2.5 + (i % 7) * 0.48,
      angle: (i / particleCount) * Math.PI * 2,
      speed: 0.12 + (i % 5) * 0.04,
      yOffset: ((i % 11) - 5) * 0.42,
      scale: 0.55 + (i % 4) * 0.25,
    }));
    particles.frustumCulled = false;
    scene.add(particles);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const onPointerMove = (e: PointerEvent) => {
      const rect = mount.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      _pointerTarget.set(THREE.MathUtils.clamp(nx, -1, 1), THREE.MathUtils.clamp(ny, -1, 1));
    };
    window.addEventListener('pointermove', onPointerMove);

    const onResize = () => {
      if (!mount) return;
      const w = mount.clientWidth || window.innerWidth;
      const h = mount.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    crestGroup.scale.setScalar(0.55);
    let rotY = -0.35;
    let rotX = 0.08;
    let currentScale = 0.55;
    let elapsed = 0;
    let lastTime = performance.now();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const delta = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += delta;

      currentScale = THREE.MathUtils.damp(currentScale, 1.0, 3.6, delta);
      crestGroup.scale.setScalar(currentScale);

      const targetY = _pointerTarget.x * 0.44 + Math.sin(elapsed * 0.65) * 0.14;
      const targetX = -_pointerTarget.y * 0.3 + Math.cos(elapsed * 0.5) * 0.06;
      rotY = THREE.MathUtils.damp(rotY, targetY, 4.5, delta);
      rotX = THREE.MathUtils.damp(rotX, targetX, 4.5, delta);

      crestGroup.rotation.y = rotY;
      crestGroup.rotation.x = rotX;
      crestGroup.position.y = Math.sin(elapsed * 1.1) * 0.07;

      cursorSpot.position.x = THREE.MathUtils.damp(cursorSpot.position.x, _pointerTarget.x * 3.2, 5, delta);
      cursorSpot.position.y = THREE.MathUtils.damp(cursorSpot.position.y, _pointerTarget.y * 2.2, 5, delta);

      coreMesh.rotation.y += delta * 0.8;
      ringA.rotation.z += delta * 0.25;
      ringB.rotation.z -= delta * 0.18;

      for (let i = 0; i < particleCount; i++) {
        const s = pSeeds[i];
        const a = s.angle + elapsed * s.speed;
        _dummy.position.set(
          Math.cos(a) * s.radius,
          s.yOffset + Math.sin(elapsed * 0.9 + i) * 0.14,
          Math.sin(a) * s.radius * 0.65 - 1.2,
        );
        _dummy.rotation.set(elapsed + i, elapsed * 0.5, 0);
        _dummy.scale.setScalar(s.scale);
        _dummy.updateMatrix();
        particles.setMatrixAt(i, _dummy.matrix);
      }
      particles.instanceMatrix.needsUpdate = true;

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      shieldGeo.dispose();
      vGeo.dispose();
      coreGeo.dispose();
      ringGeo.dispose();
      discGeo.dispose();
      pGeo.dispose();
      burgundyMetal.dispose();
      cherryMetal.dispose();
      crystalMat.dispose();
      pearlCreamMetal.dispose();
      discMat.dispose();
      pMat.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [reducedMotion]);

  return (
    <section className="relative min-h-screen w-full overflow-hidden bg-[#FFF6E8] flex flex-col justify-between">
      {/* 3D WebGL Mount or Reduced-Motion Architectural Fallback */}
      {!reducedMotion && !contextLost ? (
        <div ref={containerRef} className="absolute inset-0 w-full h-full" />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center bg-[radial-gradient(circle_at_center,#FFE8D9_0%,#FFF6E8_68%)]">
          <svg width="180" height="180" viewBox="0 0 180 180" fill="none" aria-hidden="true">
            <polygon
              points="90,12 158,51 158,129 90,168 22,129 22,51"
              stroke="#780D24"
              strokeWidth="4"
              fill="#FFF3E0"
            />
            <path d="M54 56H74L90 104L106 56H126L98 130H82L54 56Z" fill="#B5122A" />
          </svg>
        </div>
      )}

      {/* Top minimal wordmark bar (no backdrop-filter over WebGL) */}
      <header className="relative z-10 flex items-center justify-between px-6 sm:px-10 py-6">
        <span className="font-display text-lg font-bold tracking-tight text-[#292323]">
          VYBE<span className="text-[#B5122A]">PASS</span>
        </span>
        <button
          type="button"
          onClick={onEnter}
          className="px-4 py-2 text-xs font-semibold text-[#780D24] hover:text-[#B5122A] border border-[#B5122A]/25 rounded-xl bg-[#FFFDF9]/94 shadow-[0_8px_20px_-6px_rgba(120,13,36,0.16),inset_0_1px_0_rgba(255,255,255,0.98)] transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          Skip Intro
        </button>
      </header>

      {/* Bottom semantic DOM typography & primary entry */}
      <div className="relative z-10 px-6 sm:px-10 pb-10 pt-24 bg-gradient-to-t from-[#FFF6E8] via-[#FFF6E8]/90 to-transparent">
        <div className="max-w-3xl mx-auto text-center space-y-5">
          <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#780D24]">
            Apex Technical Solutionz
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#292323] text-balance">
            Every Event. One Pass. Infinite Experiences.
          </h1>
          <p className="text-sm sm:text-base text-[#5E5252] max-w-xl mx-auto leading-relaxed">
            Commercial event discovery, atomic ticket commerce, cryptographic QR passes, and verified university ecosystems.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={onEnter}
              className="glass-cta px-8 py-3.5 rounded-2xl text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              Enter Platform
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

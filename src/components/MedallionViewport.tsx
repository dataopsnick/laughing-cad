import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import type { BuiltEmblem, EmblemPartMesh } from '../cad/emblemBabel';
import {
  createPartMaterial,
  createProceduralTextures,
  type FinishId,
  type ProceduralTextureBundle,
} from '../cad/materials';

export type CameraPresetId = 'hero' | 'top' | 'visor' | 'iso';

interface CameraPreset {
  pos: [number, number, number];
  target: [number, number, number];
}

const CAMERA_PRESETS: Record<CameraPresetId, CameraPreset> = {
  hero: { pos: [14, 118, 92], target: [2, 2, 0] },
  top: { pos: [2, 152, 6], target: [2, 2, 0] },
  visor: { pos: [98, 28, 66], target: [12, 4, -8] },
  iso: { pos: [-78, 94, 86], target: [2, 3, 0] },
};

// Pre-allocated scratch math helpers (zero GC in render loop)
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();
const _pointerNdc = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();
const _emissiveHighlight = new THREE.Color('#228be6');
const _emissiveSelected = new THREE.Color('#38bdf8');
const _emissiveBlack = new THREE.Color('#000000');

interface PartEntry {
  meta: EmblemPartMesh;
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>;
  edges: THREE.LineSegments<THREE.EdgesGeometry, THREE.LineBasicMaterial>;
}

interface MedallionViewportProps {
  emblem: BuiltEmblem;
  finish: FinishId;
  explodeAmount: number;
  showEdges: boolean;
  autoSpin: boolean;
  cameraPreset: CameraPresetId;
  cameraTrigger: number;
  selectedPartId: string | null;
  onSelectPart: (part: EmblemPartMesh | null) => void;
  onHoverPart: (part: EmblemPartMesh | null) => void;
}

export function MedallionViewport({
  emblem,
  finish,
  explodeAmount,
  showEdges,
  autoSpin,
  cameraPreset,
  cameraTrigger,
  selectedPartId,
  onSelectPart,
  onHoverPart,
}: MedallionViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  // Refs synced from props so React state changes never tear down the WebGL context
  const explodeTargetRef = useRef(explodeAmount);
  const explodeCurrentRef = useRef(explodeAmount);
  const showEdgesRef = useRef(showEdges);
  const autoSpinRef = useRef(autoSpin);
  const finishRef = useRef(finish);
  const selectedPartIdRef = useRef(selectedPartId);
  const hoveredPartIdRef = useRef<string | null>(null);
  const onSelectPartRef = useRef(onSelectPart);
  const onHoverPartRef = useRef(onHoverPart);

  explodeTargetRef.current = explodeAmount;
  showEdgesRef.current = showEdges;
  autoSpinRef.current = autoSpin;
  finishRef.current = finish;
  selectedPartIdRef.current = selectedPartId;
  onSelectPartRef.current = onSelectPart;
  onHoverPartRef.current = onHoverPart;

  // Imperative scene hooks populated on mount
  const sceneApiRef = useRef<{
    rebuildEmblem: (built: BuiltEmblem, finishId: FinishId, showEdgesFlag: boolean) => void;
    applyFinish: (finishId: FinishId) => void;
    applyEdges: (visible: boolean) => void;
    triggerCameraPreset: (preset: CameraPresetId) => void;
    requestRender: () => void;
    syncHighlights: () => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // 1. Software WebGL detection via GPU renderer string (never UA)
    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    // 2. Scene, Camera, Renderer
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0e1116');
    scene.fog = new THREE.FogExp2('#0e1116', 0.0022);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.5, 900);
    camera.position.set(...CAMERA_PRESETS.hero.pos);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    // 3. Mandatory RoomEnvironment Studio IBL (on every device)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.85;
    pmremGenerator.dispose();

    // 4. Three-point Studio Lighting + Softbox Panels (skip RectAreaLight on software WebGL)
    const hemiLight = new THREE.HemisphereLight('#c8dcf4', '#1a1d24', 0.65);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff5e6', 1.85);
    keyLight.position.set(70, 125, 80);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 20;
    keyLight.shadow.camera.far = 320;
    keyLight.shadow.camera.left = -80;
    keyLight.shadow.camera.right = 80;
    keyLight.shadow.camera.top = 80;
    keyLight.shadow.camera.bottom = -80;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.04;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#7cc4fa', 0.85);
    rimLight.position.set(-90, 60, -85);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight('#d9e4f5', 0.45);
    fillLight.position.set(-50, 35, 95);
    scene.add(fillLight);

    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softboxTop = new THREE.RectAreaLight('#ffffff', 2.4, 90, 40);
      softboxTop.position.set(-20, 95, 25);
      softboxTop.lookAt(0, 0, 0);
      scene.add(softboxTop);
    }

    // 5. Procedural Textures & Metrology Stage Plinth
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const textures: ProceduralTextureBundle = createProceduralTextures(maxAniso);

    // Infinite dark studio deck
    const deckGeo = new THREE.PlaneGeometry(700, 700);
    const deckMat = new THREE.MeshStandardMaterial({
      color: '#11151c',
      roughness: 0.88,
      metalness: 0.12,
    });
    const deckMesh = new THREE.Mesh(deckGeo, deckMat);
    deckMesh.rotation.x = -Math.PI / 2;
    deckMesh.position.y = -0.14;
    deckMesh.receiveShadow = true;
    scene.add(deckMesh);

    // Metrology radial calibration overlay (offset cleanly above deck with polygonOffset)
    const dialGeo = new THREE.PlaneGeometry(160, 160);
    const dialMat = new THREE.MeshBasicMaterial({
      map: textures.metrologyFloor,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const dialMesh = new THREE.Mesh(dialGeo, dialMat);
    dialMesh.rotation.x = -Math.PI / 2;
    dialMesh.position.y = -0.08;
    scene.add(dialMesh);

    // Soft radial contact shadow directly beneath medallion_base
    const shadowGeo = new THREE.PlaneGeometry(126, 126);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.52,
    });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = -0.04;
    scene.add(shadowMesh);

    // 6. Medallion Assembly Root (rotates CAD XY+Z into World XZ+Y)
    const assemblyGroup = new THREE.Group();
    const cadPlaneGroup = new THREE.Group();
    cadPlaneGroup.rotation.x = -Math.PI / 2;
    assemblyGroup.add(cadPlaneGroup);
    scene.add(assemblyGroup);

    let partEntries: PartEntry[] = [];

    // 7. OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS.hero.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 42;
    controls.maxDistance = 320;
    controls.maxPolarAngle = Math.PI / 2 - 0.03;
    controls.update();

    // Active smooth transitions
    let camTransitionActive = false;
    let lastTime = performance.now();
    let disposed = false;
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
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

    function syncHighlights() {
      const sel = selectedPartIdRef.current;
      const hov = hoveredPartIdRef.current;
      for (const entry of partEntries) {
        const isSel = entry.meta.id === sel;
        const isHov = entry.meta.id === hov;
        if (isSel) {
          entry.mesh.material.emissive.copy(_emissiveSelected);
          entry.mesh.material.emissiveIntensity = 0.28;
        } else if (isHov) {
          entry.mesh.material.emissive.copy(_emissiveHighlight);
          entry.mesh.material.emissiveIntensity = 0.16;
        } else {
          entry.mesh.material.emissive.copy(_emissiveBlack);
          entry.mesh.material.emissiveIntensity = 0;
        }
      }
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame((now) => {
        if (disposed) return;
        renderDirty = false;
        const dt = Math.min((now - lastTime) / 1000, 0.1);
        lastTime = now;

        let needsMoreFrames = false;

        // Smooth camera preset damping
        if (camTransitionActive) {
          if (isSoftwareGl) {
            camera.position.copy(_camGoalPos);
            controls.target.copy(_camGoalTarget);
            camTransitionActive = false;
          } else {
            const lambda = 7.5;
            camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoalPos.x, lambda, dt);
            camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoalPos.y, lambda, dt);
            camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoalPos.z, lambda, dt);
            controls.target.x = THREE.MathUtils.damp(controls.target.x, _camGoalTarget.x, lambda, dt);
            controls.target.y = THREE.MathUtils.damp(controls.target.y, _camGoalTarget.y, lambda, dt);
            controls.target.z = THREE.MathUtils.damp(controls.target.z, _camGoalTarget.z, lambda, dt);
            if (
              camera.position.distanceToSquared(_camGoalPos) < 0.04 &&
              controls.target.distanceToSquared(_camGoalTarget) < 0.01
            ) {
              camera.position.copy(_camGoalPos);
              controls.target.copy(_camGoalTarget);
              camTransitionActive = false;
            } else {
              needsMoreFrames = true;
            }
          }
        }

        // Smooth exploded layer separation
        const explodeDiff = Math.abs(explodeTargetRef.current - explodeCurrentRef.current);
        if (explodeDiff > 0.001) {
          explodeCurrentRef.current = isSoftwareGl
            ? explodeTargetRef.current
            : THREE.MathUtils.damp(explodeCurrentRef.current, explodeTargetRef.current, 9.0, dt);
          if (Math.abs(explodeTargetRef.current - explodeCurrentRef.current) <= 0.001) {
            explodeCurrentRef.current = explodeTargetRef.current;
          } else {
            needsMoreFrames = true;
          }
          const e = explodeCurrentRef.current;
          for (const entry of partEntries) {
            const lift = e * entry.meta.explodeOrder * 9.5;
            entry.mesh.position.z = lift;
            entry.edges.position.z = lift;
          }
        }

        // Optional turntable spin (only on hardware WebGL)
        if (autoSpinRef.current && !isSoftwareGl) {
          assemblyGroup.rotation.y += dt * 0.28;
          needsMoreFrames = true;
        }

        const controlsChanged = controls.update();
        if (controlsChanged && controls.enableDamping) {
          needsMoreFrames = true;
        }

        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || needsMoreFrames) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    // Cancel camera preset when user drags
    const handleControlsStart = () => {
      camTransitionActive = false;
    };
    const handleControlsChange = () => {
      requestRender();
    };
    controls.addEventListener('start', handleControlsStart);
    controls.addEventListener('change', handleControlsChange);

    // Build / dispose medallion parts
    function disposeParts() {
      for (const entry of partEntries) {
        cadPlaneGroup.remove(entry.mesh);
        cadPlaneGroup.remove(entry.edges);
        entry.mesh.geometry.dispose();
        entry.mesh.material.dispose();
        entry.edges.geometry.dispose();
        entry.edges.material.dispose();
      }
      partEntries = [];
    }

    function rebuildEmblem(built: BuiltEmblem, finishId: FinishId, showEdgesFlag: boolean) {
      disposeParts();
      const e = explodeCurrentRef.current;

      for (const part of built.parts) {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(part.positions, 3));
        geometry.computeVertexNormals();

        // Planar XY UV coordinates in mm for crisp brushed-metal mapping
        const vertCount = part.positions.length / 3;
        const uvs = new Float32Array(vertCount * 2);
        for (let i = 0; i < vertCount; i++) {
          uvs[i * 2] = part.positions[i * 3] / 100 + 0.5;
          uvs[i * 2 + 1] = part.positions[i * 3 + 1] / 100 + 0.5;
        }
        geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));

        const material = createPartMaterial(finishId, part.role, part.cadColor, textures);
        const mesh = new THREE.Mesh(geometry, material);
        mesh.name = part.id;
        mesh.castShadow = !isSoftwareGl;
        mesh.receiveShadow = !isSoftwareGl;
        mesh.layers.enable(1); // Layer 1 dedicated for fast raycasting

        const edgesGeo = new THREE.EdgesGeometry(geometry, 24);
        const edgesMat = new THREE.LineBasicMaterial({
          color: finishId === 'sla_resin' ? '#334155' : '#93c5fd',
          transparent: true,
          opacity: 0.42,
        });
        const edges = new THREE.LineSegments(edgesGeo, edgesMat);
        edges.visible = showEdgesFlag;

        const lift = e * part.explodeOrder * 9.5;
        mesh.position.z = lift;
        edges.position.z = lift;

        cadPlaneGroup.add(mesh);
        cadPlaneGroup.add(edges);
        partEntries.push({ meta: part, mesh, edges });
      }

      // Scale contact shadow to base diameter
      const shadowScale = (built.metrics.diameterMm / 100) * 1.02;
      shadowMesh.scale.set(shadowScale, shadowScale, 1);

      syncHighlights();
      requestRender();
    }

    function applyFinish(finishId: FinishId) {
      for (const entry of partEntries) {
        const oldMat = entry.mesh.material;
        entry.mesh.material = createPartMaterial(finishId, entry.meta.role, entry.meta.cadColor, textures);
        oldMat.dispose();
        entry.edges.material.color.set(finishId === 'sla_resin' ? '#334155' : '#93c5fd');
      }
      syncHighlights();
      requestRender();
    }

    function applyEdges(visible: boolean) {
      for (const entry of partEntries) {
        entry.edges.visible = visible;
      }
      requestRender();
    }

    function triggerCameraPreset(presetId: CameraPresetId) {
      const preset = CAMERA_PRESETS[presetId];
      _camGoalPos.set(...preset.pos);
      _camGoalTarget.set(...preset.target);
      camTransitionActive = true;
      requestRender();
    }

    // Raycasting for shell hover & click inspection (throttled)
    _raycaster.layers.set(1);
    let lastRaycastMs = 0;
    let pointerDownPos = { x: 0, y: 0 };

    function pickPart(clientX: number, clientY: number): EmblemPartMesh | null {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;
      _pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_pointerNdc, camera);
      const meshes = partEntries.map((e) => e.mesh);
      const hits = _raycaster.intersectObjects(meshes, false);
      if (hits.length === 0) return null;
      const hitMesh = hits[0].object;
      const found = partEntries.find((e) => e.mesh === hitMesh);
      return found ? found.meta : null;
    }

    const handlePointerMove = (ev: PointerEvent) => {
      if (ev.buttons !== 0) return; // Skip while orbiting
      const now = performance.now();
      if (now - lastRaycastMs < 48) return;
      lastRaycastMs = now;
      const hit = pickPart(ev.clientX, ev.clientY);
      const nextId = hit ? hit.id : null;
      if (nextId !== hoveredPartIdRef.current) {
        hoveredPartIdRef.current = nextId;
        renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';
        onHoverPartRef.current(hit);
        syncHighlights();
        requestRender();
      }
    };

    const handlePointerDown = (ev: PointerEvent) => {
      pointerDownPos = { x: ev.clientX, y: ev.clientY };
    };

    const handlePointerUp = (ev: PointerEvent) => {
      const dist = Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y);
      if (dist > 5) return; // Was an orbit drag, not a click
      const hit = pickPart(ev.clientX, ev.clientY);
      if (hit && hit.id === selectedPartIdRef.current) {
        onSelectPartRef.current(null);
      } else {
        onSelectPartRef.current(hit);
      }
    };

    const handlePointerLeave = () => {
      if (hoveredPartIdRef.current !== null) {
        hoveredPartIdRef.current = null;
        onHoverPartRef.current(null);
        syncHighlights();
        requestRender();
      }
    };

    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('pointerleave', handlePointerLeave);

    // WebGL context lost / restored handling
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    // ResizeObserver for crisp container fitting
    const resizeObserver = new ResizeObserver(() => {
      if (!container || disposed) return;
      const w = container.clientWidth || 1;
      const h = container.clientHeight || 1;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    resizeObserver.observe(container);

    // Initial build & shader pre-warm
    rebuildEmblem(emblem, finishRef.current, showEdgesRef.current);
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    sceneApiRef.current = {
      rebuildEmblem,
      applyFinish,
      applyEdges,
      triggerCameraPreset,
      requestRender,
      syncHighlights,
    };

    return () => {
      disposed = true;
      sceneApiRef.current = null;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', handleControlsStart);
      controls.removeEventListener('change', handleControlsChange);
      controls.dispose();
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('pointerleave', handlePointerLeave);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      disposeParts();
      deckGeo.dispose();
      deckMat.dispose();
      dialGeo.dispose();
      dialMat.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      textures.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // Mount WebGL context strictly once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // React to emblem geometry changes
  useEffect(() => {
    sceneApiRef.current?.rebuildEmblem(emblem, finishRef.current, showEdgesRef.current);
  }, [emblem]);

  // React to finish changes
  useEffect(() => {
    sceneApiRef.current?.applyFinish(finish);
  }, [finish]);

  // React to edges toggle
  useEffect(() => {
    sceneApiRef.current?.applyEdges(showEdges);
  }, [showEdges]);

  // React to explode slider / autoSpin / selection highlight
  useEffect(() => {
    sceneApiRef.current?.syncHighlights();
    sceneApiRef.current?.requestRender();
  }, [explodeAmount, autoSpin, selectedPartId]);

  // React to camera preset trigger
  useEffect(() => {
    if (cameraTrigger === 0) return;
    sceneApiRef.current?.triggerCameraPreset(cameraPreset);
  }, [cameraPreset, cameraTrigger]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0e1116]">
      <div ref={mountRef} className="h-full w-full" />
      {contextLost && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#0e1116]/95 p-6 text-center">
          <div className="max-w-sm border border-slate-700 bg-[#151a22] p-6">
            <h2 className="font-display text-lg font-semibold text-slate-100">WebGL Context Suspended</h2>
            <p className="mt-2 text-sm text-slate-400">
              Your graphics driver reset the 3D viewport. STEP and STL CAD exports remain available from the top bar.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

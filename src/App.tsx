import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, X } from 'lucide-react';
import {
  buildEmblemFromSeed,
  DEFAULT_PARODY_SEED,
  emblemToBinaryStl,
  encodeSeed,
  generateRandomSeed,
  seedToStep,
  type EmblemPartMesh,
  type EmblemSpec,
} from './cad/emblemBabel';
import type { FinishId } from './cad/materials';
import { ControlDock, type DockTab } from './components/ControlDock';
import { MedallionViewport, type CameraPresetId } from './components/MedallionViewport';

function triggerFileDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function App() {
  const [seedHex, setSeedHex] = useState<string>(DEFAULT_PARODY_SEED);
  const [finish, setFinish] = useState<FinishId>('cobalt_steel');
  const [explodeAmount, setExplodeAmount] = useState<number>(0);
  const [showEdges, setShowEdges] = useState<boolean>(false);
  const [autoSpin, setAutoSpin] = useState<boolean>(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('hero');
  const [cameraTrigger, setCameraTrigger] = useState<number>(0);

  const [dockOpen, setDockOpen] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<DockTab>('inspect');
  const [selectedPart, setSelectedPart] = useState<EmblemPartMesh | null>(null);
  const [hoveredPart, setHoveredPart] = useState<EmblemPartMesh | null>(null);

  const emblem = useMemo(() => buildEmblemFromSeed(seedHex), [seedHex]);

  // Keep selected part synced if geometry rebuilds
  const inspectedPart = useMemo(() => {
    if (selectedPart) {
      return emblem.parts.find((p) => p.id === selectedPart.id) || null;
    }
    if (hoveredPart) {
      return emblem.parts.find((p) => p.id === hoveredPart.id) || null;
    }
    return null;
  }, [emblem.parts, selectedPart, hoveredPart]);

  // Keyboard shortcut 'H' to toggle Zen Mode / HUD collapse
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'h' || e.key === 'H') {
        setDockOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleSelectNavTab = useCallback((tab: DockTab) => {
    setActiveTab(tab);
    setDockOpen(true);
  }, []);

  const handleSelectCamera = useCallback((cam: CameraPresetId) => {
    setCameraPreset(cam);
    setCameraTrigger((n) => n + 1);
  }, []);

  const handleUpdateSpec = useCallback((nextSpec: EmblemSpec) => {
    setSeedHex(encodeSeed(nextSpec));
  }, []);

  const handleResetParody = useCallback(() => {
    setSeedHex(DEFAULT_PARODY_SEED);
  }, []);

  const handleRandomizeSeed = useCallback(() => {
    setSeedHex(generateRandomSeed(64));
  }, []);

  const handleDownloadStep = useCallback(() => {
    const { stepText } = seedToStep(emblem.seedHex, 'relief_medallion');
    const blob = new Blob([stepText], { type: 'application/step;charset=utf-8' });
    triggerFileDownload(blob, 'relief_medallion.step');
  }, [emblem.seedHex]);

  const handleDownloadStl = useCallback(() => {
    const stlBuffer = emblemToBinaryStl(emblem);
    const blob = new Blob([stlBuffer], { type: 'application/octet-stream' });
    triggerFileDownload(blob, 'relief_medallion.stl');
  }, [emblem]);

  const gapEndDeg = (emblem.spec.outerGapStartDeg + emblem.spec.outerGapSpanDeg) % 360;

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0e1116] text-slate-100">
      {/* Full-Viewport 3D Studio Canvas */}
      <div className="absolute inset-0">
        <MedallionViewport
          emblem={emblem}
          finish={finish}
          explodeAmount={explodeAmount}
          showEdges={showEdges}
          autoSpin={autoSpin}
          cameraPreset={cameraPreset}
          cameraTrigger={cameraTrigger}
          selectedPartId={selectedPart?.id ?? null}
          onSelectPart={setSelectedPart}
          onHoverPart={setHoveredPart}
        />
      </div>

      {/* Top Navigation Bar (Strict 3-Zone Contract, solid surface, zero pills) */}
      <header className="pointer-events-auto relative z-20 flex items-center justify-between gap-8 border-b border-white/10 bg-[#0e1116]/94 px-6 py-3.5">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="#viewport"
          onClick={(e) => {
            e.preventDefault();
            handleSelectCamera('hero');
          }}
          className="font-display text-base font-semibold tracking-tight text-slate-100 whitespace-nowrap shrink-0"
        >
          Babel STEP
        </a>

        {/* Zone 2: 4 Single-line Navigation Links */}
        <nav className="hidden items-center gap-6 text-sm font-medium text-slate-400 md:flex" aria-label="Workspace">
          {(
            [
              { id: 'inspect', label: 'Inspect' },
              { id: 'seed', label: 'Seed Codec' },
              { id: 'params', label: 'Parameters' },
              { id: 'export', label: 'CAD Export' },
            ] as const
          ).map((item) => {
            const isCurrent = dockOpen && activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNavTab(item.id)}
                className={`border-b-2 py-0.5 text-sm whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 ${
                  isCurrent
                    ? 'border-sky-400 text-slate-100'
                    : 'border-transparent hover:border-slate-500 hover:text-slate-200'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={handleDownloadStep}
            className="flex items-center gap-2 rounded-md bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 whitespace-nowrap shrink-0 transition-colors hover:bg-sky-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export STEP</span>
          </button>
        </div>
      </header>

      {/* Quiet Unboxed Metrology Readout & Part Inspector (Top-Left below header) */}
      <div className="pointer-events-none relative z-10 flex flex-col items-start gap-1.5 px-6 pt-4">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-400 font-mono-tabular">
          <span className="text-slate-200">Ø {emblem.metrics.diameterMm.toFixed(1)} mm</span>
          <span aria-hidden="true">·</span>
          <span>Z 0–{emblem.metrics.maxZ.toFixed(1)} mm</span>
          <span aria-hidden="true">·</span>
          <span>
            Ring Gap {emblem.spec.outerGapStartDeg.toFixed(0)}°–{gapEndDeg.toFixed(0)}°
          </span>
          <span aria-hidden="true">·</span>
          <span>Visor X +{emblem.metrics.visorTipX.toFixed(1)} mm</span>
          <span aria-hidden="true">·</span>
          <span>{emblem.metrics.shellCount} Shells</span>
          <span aria-hidden="true">·</span>
          <span className={emblem.metrics.isWatertight ? 'text-emerald-400' : 'text-amber-400'}>
            {emblem.metrics.isWatertight ? 'Watertight' : 'Open Edges'}
          </span>
        </div>

        {inspectedPart && (
          <div className="pointer-events-auto flex items-center gap-2.5 text-xs font-mono-tabular text-sky-300">
            <span className="font-semibold text-slate-100">{inspectedPart.label}</span>
            <span aria-hidden="true" className="text-slate-500">
              ·
            </span>
            <span>
              Z {inspectedPart.zMin.toFixed(1)}–{inspectedPart.zMax.toFixed(1)} mm
            </span>
            <span aria-hidden="true" className="text-slate-500">
              ·
            </span>
            <span>{inspectedPart.triangleCount.toLocaleString()} triangles</span>
            {inspectedPart.voxelCount ? (
              <>
                <span aria-hidden="true" className="text-slate-500">
                  ·
                </span>
                <span>{inspectedPart.voxelCount} voxel blocks</span>
              </>
            ) : null}
            {selectedPart && (
              <button
                type="button"
                onClick={() => setSelectedPart(null)}
                className="ml-1 inline-flex items-center text-slate-400 transition-colors hover:text-slate-100"
                aria-label="Clear selected shell"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Collapsible Bottom Control Dock */}
      <ControlDock
        open={dockOpen}
        onToggleOpen={() => setDockOpen((prev) => !prev)}
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        emblem={emblem}
        finish={finish}
        onChangeFinish={setFinish}
        explodeAmount={explodeAmount}
        onChangeExplode={setExplodeAmount}
        showEdges={showEdges}
        onToggleEdges={() => setShowEdges((prev) => !prev)}
        autoSpin={autoSpin}
        onToggleAutoSpin={() => setAutoSpin((prev) => !prev)}
        activeCamera={cameraPreset}
        onSelectCamera={handleSelectCamera}
        onApplySeedHex={setSeedHex}
        onUpdateSpec={handleUpdateSpec}
        onResetParody={handleResetParody}
        onRandomizeSeed={handleRandomizeSeed}
        onDownloadStep={handleDownloadStep}
        onDownloadStl={handleDownloadStl}
      />
    </div>
  );
}

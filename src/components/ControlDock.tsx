import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  RotateCcw,
  Shuffle,
} from 'lucide-react';
import {
  DEFAULT_PARODY_SPEC,
  encodeSeed,
  parseSeedString,
  seedToStep,
  type BuiltEmblem,
  type EmblemSpec,
} from '../cad/emblemBabel';
import { FINISH_PRESETS, type FinishId } from '../cad/materials';
import type { CameraPresetId } from './MedallionViewport';

export type DockTab = 'inspect' | 'seed' | 'params' | 'export';

interface ControlDockProps {
  open: boolean;
  onToggleOpen: () => void;
  activeTab: DockTab;
  onChangeTab: (tab: DockTab) => void;
  emblem: BuiltEmblem;
  finish: FinishId;
  onChangeFinish: (finish: FinishId) => void;
  explodeAmount: number;
  onChangeExplode: (val: number) => void;
  showEdges: boolean;
  onToggleEdges: () => void;
  autoSpin: boolean;
  onToggleAutoSpin: () => void;
  activeCamera: CameraPresetId;
  onSelectCamera: (cam: CameraPresetId) => void;
  onApplySeedHex: (hex: string) => void;
  onUpdateSpec: (nextSpec: EmblemSpec) => void;
  onResetParody: () => void;
  onRandomizeSeed: () => void;
  onDownloadStep: () => void;
  onDownloadStl: () => void;
}

const CAMERA_BUTTONS: readonly { id: CameraPresetId; label: string }[] = [
  { id: 'hero', label: '3/4 View' },
  { id: 'top', label: 'Top Plan' },
  { id: 'visor', label: 'Visor Profile' },
  { id: 'iso', label: 'Isometric' },
];

export function ControlDock({
  open,
  onToggleOpen,
  activeTab,
  onChangeTab,
  emblem,
  finish,
  onChangeFinish,
  explodeAmount,
  onChangeExplode,
  showEdges,
  onToggleEdges,
  autoSpin,
  onToggleAutoSpin,
  activeCamera,
  onSelectCamera,
  onApplySeedHex,
  onUpdateSpec,
  onResetParody,
  onRandomizeSeed,
  onDownloadStep,
  onDownloadStl,
}: ControlDockProps) {
  const [seedDraft, setSeedDraft] = useState(emblem.seedHex);
  const [seedError, setSeedError] = useState<string | null>(null);
  const [copiedSeed, setCopiedSeed] = useState(false);
  const [copiedStep, setCopiedStep] = useState(false);

  useEffect(() => {
    setSeedDraft(emblem.seedHex);
    setSeedError(null);
  }, [emblem.seedHex]);

  // Compute STEP preview lazily only when Export tab is open
  const stepPreview = useMemo(() => {
    if (activeTab !== 'export') return null;
    const { stepText, entityCount, byteSize } = seedToStep(emblem.seedHex, 'relief_medallion');
    const lines = stepText.split('\n');
    const snippet = [...lines.slice(0, 14), '  ...', ...lines.slice(-6)].join('\n');
    return { entityCount, byteSize, snippet, fullText: stepText };
  }, [activeTab, emblem.seedHex]);

  const handleSeedApply = () => {
    const parsed = parseSeedString(seedDraft);
    if (!parsed.ok) {
      setSeedError(parsed.error);
      return;
    }
    setSeedError(null);
    onApplySeedHex(parsed.hex);
  };

  const handleCopySeed = async () => {
    try {
      await navigator.clipboard.writeText(emblem.seedHex);
      setCopiedSeed(true);
      window.setTimeout(() => setCopiedSeed(false), 1600);
    } catch {
      // Clipboard blocked in sandbox — fallback ignored cleanly
    }
  };

  const handleCopyStep = async () => {
    if (!stepPreview) return;
    try {
      await navigator.clipboard.writeText(stepPreview.fullText);
      setCopiedStep(true);
      window.setTimeout(() => setCopiedStep(false), 1600);
    } catch {
      // Clipboard blocked in sandbox
    }
  };

  const spec = emblem.spec;
  const updateField = <K extends keyof EmblemSpec>(key: K, value: EmblemSpec[K]) => {
    const next: EmblemSpec = { ...spec, [key]: value };
    onUpdateSpec(next);
  };

  const updateBarField = <K extends keyof EmblemSpec['bar']>(key: K, value: EmblemSpec['bar'][K]) => {
    const next: EmblemSpec = { ...spec, bar: { ...spec.bar, [key]: value } };
    onUpdateSpec(next);
  };

  const isParodyDefault = emblem.seedHex === encodeSeed(DEFAULT_PARODY_SPEC);

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex flex-col items-center px-4 pb-5"
      aria-label="CAD Controls"
    >
      <div
        className="pointer-events-auto flex w-full max-w-[920px] flex-col items-center transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]"
        style={{ transform: open ? 'translateY(0)' : 'translateY(calc(100% - 36px))' }}
      >
        {/* Collapse / Expand Handle */}
        <button
          type="button"
          onClick={onToggleOpen}
          className="flex h-9 items-center gap-2 rounded-t-lg border border-b-0 border-white/12 bg-[#141820]/96 px-4 text-xs font-medium text-slate-300 transition-colors hover:bg-[#1b212c] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
          title="Toggle Controls (H)"
        >
          {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          <span className="whitespace-nowrap">{open ? 'Hide Controls' : 'Show Controls'}</span>
        </button>

        {/* Main Solid Obsidian Control Dock (no backdrop-filter over WebGL) */}
        <div className="w-full rounded-lg border border-white/12 bg-[#141820]/96 shadow-2xl">
          {/* Compact Tab Bar */}
          <div className="flex items-center justify-between gap-4 border-b border-white/10 px-4 py-2">
            <div className="flex items-center gap-1" role="tablist" aria-label="Control categories">
              {(
                [
                  { id: 'inspect', label: 'Inspect' },
                  { id: 'seed', label: 'Seed Codec' },
                  { id: 'params', label: 'Parameters' },
                  { id: 'export', label: 'CAD Export' },
                ] as const
              ).map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => onChangeTab(tab.id)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 ${
                      active
                        ? 'bg-sky-500/18 text-sky-300'
                        : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="hidden items-center gap-2 text-xs text-slate-400 sm:flex font-mono-tabular">
              <span>{emblem.seedBits} bits</span>
              <span aria-hidden="true">·</span>
              <span>{emblem.metrics.triangleCount.toLocaleString()} tris</span>
              <span aria-hidden="true">·</span>
              <span>{emblem.metrics.voxelCount} voxels</span>
            </div>
          </div>

          {/* Tab Panel Content */}
          <div className="p-4">
            {activeTab === 'inspect' && (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-center">
                {/* Exploded Assembly Slider */}
                <div className="md:col-span-4">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <label htmlFor="explode-slider" className="font-medium text-slate-300">
                      Exploded Layers
                    </label>
                    <span className="font-mono-tabular text-sky-300">
                      {Math.round(explodeAmount * 100)}%
                    </span>
                  </div>
                  <input
                    id="explode-slider"
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={explodeAmount}
                    onChange={(e) => onChangeExplode(parseFloat(e.target.value))}
                    className="cad-slider w-full"
                  />
                </div>

                {/* Material Finishes */}
                <div className="md:col-span-5">
                  <div className="mb-1.5 text-xs font-medium text-slate-300">Surface Finish</div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {FINISH_PRESETS.map((preset) => {
                      const active = finish === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => onChangeFinish(preset.id)}
                          className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 ${
                            active
                              ? 'border-sky-400/70 bg-sky-500/15 text-slate-100'
                              : 'border-white/10 bg-white/[0.03] text-slate-400 hover:border-white/20 hover:text-slate-200'
                          }`}
                        >
                          <span className="flex h-3 w-3 overflow-hidden rounded-[2px] border border-white/25">
                            <span className="h-full w-1/2" style={{ backgroundColor: preset.swatchBase }} />
                            <span className="h-full w-1/2" style={{ backgroundColor: preset.swatchRelief }} />
                          </span>
                          <span>{preset.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Camera & View Toggles */}
                <div className="md:col-span-3">
                  <div className="mb-1.5 text-xs font-medium text-slate-300">Camera & Display</div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {CAMERA_BUTTONS.map((btn) => (
                      <button
                        key={btn.id}
                        type="button"
                        onClick={() => onSelectCamera(btn.id)}
                        className={`rounded-md border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 ${
                          activeCamera === btn.id
                            ? 'border-sky-400/70 bg-sky-500/15 text-sky-200'
                            : 'border-white/10 bg-white/[0.03] text-slate-400 hover:border-white/20 hover:text-slate-200'
                        }`}
                      >
                        {btn.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={onToggleEdges}
                      className={`rounded-md border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 ${
                        showEdges
                          ? 'border-sky-400/70 bg-sky-500/15 text-sky-200'
                          : 'border-white/10 bg-white/[0.03] text-slate-400 hover:border-white/20 hover:text-slate-200'
                      }`}
                    >
                      Edges
                    </button>
                    <button
                      type="button"
                      onClick={onToggleAutoSpin}
                      className={`rounded-md border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 ${
                        autoSpin
                          ? 'border-sky-400/70 bg-sky-500/15 text-sky-200'
                          : 'border-white/10 bg-white/[0.03] text-slate-400 hover:border-white/20 hover:text-slate-200'
                      }`}
                    >
                      Spin
                    </button>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'seed' && (
              <div className="space-y-3">
                {/* Circular Quote Input */}
                <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
                  <div className="md:col-span-8">
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <label htmlFor="quote-input" className="font-medium text-slate-300">
                        Circular Quote Voxels (R = {emblem.metrics.quoteRadiusMm.toFixed(1)} mm)
                      </label>
                      <span className="font-mono-tabular text-slate-400">
                        {spec.text.length}/80 chars · {emblem.metrics.voxelCount} blocks
                      </span>
                    </div>
                    <input
                      id="quote-input"
                      type="text"
                      maxLength={80}
                      value={spec.text}
                      onChange={(e) => updateField('text', e.target.value.toUpperCase())}
                      placeholder="Enter circular quote text..."
                      className="w-full rounded-md border border-white/15 bg-[#0c0f14] px-3 py-2 text-xs font-mono-tabular text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-2 md:col-span-4 md:justify-end">
                    <button
                      type="button"
                      onClick={onResetParody}
                      disabled={isParodyDefault}
                      className="flex items-center gap-1.5 rounded-md border border-white/15 bg-white/[0.04] px-3 py-2 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0 transition-colors hover:bg-white/[0.09] disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-sky-400"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Default Medallion</span>
                    </button>
                    <button
                      type="button"
                      onClick={onRandomizeSeed}
                      className="flex items-center gap-1.5 rounded-md border border-sky-400/40 bg-sky-500/15 px-3 py-2 text-xs font-medium text-sky-200 whitespace-nowrap shrink-0 transition-colors hover:bg-sky-500/25 focus-visible:outline-2 focus-visible:outline-sky-400"
                    >
                      <Shuffle className="h-3.5 w-3.5" />
                      <span>Random Seed</span>
                    </button>
                  </div>
                </div>

                {/* Hex Seed Bijection Input */}
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <label htmlFor="hex-seed-input" className="font-medium text-slate-300">
                      Canonical Hex Seed Bijection
                    </label>
                    <span className="font-mono-tabular text-slate-400">
                      240-bit geometry + {Math.max(0, emblem.seedBits - 240)}-bit text
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      id="hex-seed-input"
                      type="text"
                      value={seedDraft}
                      onChange={(e) => {
                        setSeedDraft(e.target.value);
                        setSeedError(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSeedApply();
                      }}
                      className="min-w-0 flex-1 rounded-md border border-white/15 bg-[#0c0f14] px-3 py-2 text-xs font-mono-tabular text-sky-200 focus:border-sky-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleSeedApply}
                      className="rounded-md bg-slate-200 px-3 py-2 text-xs font-semibold text-slate-950 whitespace-nowrap shrink-0 transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-sky-400"
                    >
                      Decode
                    </button>
                    <button
                      type="button"
                      onClick={handleCopySeed}
                      className="flex items-center gap-1.5 rounded-md border border-white/15 bg-white/[0.04] px-3 py-2 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0 transition-colors hover:bg-white/[0.09] focus-visible:outline-2 focus-visible:outline-sky-400"
                    >
                      {copiedSeed ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{copiedSeed ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  {seedError && <p className="mt-1.5 text-xs text-rose-400">{seedError}</p>}
                </div>
              </div>
            )}

            {activeTab === 'params' && (
              <div className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <label htmlFor="p-base-dia" className="text-slate-300">
                      Medallion Ø
                    </label>
                    <span className="font-mono-tabular text-sky-300">{(spec.baseRadius * 2).toFixed(1)} mm</span>
                  </div>
                  <input
                    id="p-base-dia"
                    type="range"
                    min={30}
                    max={65}
                    step={0.25}
                    value={spec.baseRadius}
                    onChange={(e) => updateField('baseRadius', parseFloat(e.target.value))}
                    className="cad-slider w-full"
                  />
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <label htmlFor="p-base-z" className="text-slate-300">
                      Base Thickness
                    </label>
                    <span className="font-mono-tabular text-sky-300">{spec.baseThickness.toFixed(2)} mm</span>
                  </div>
                  <input
                    id="p-base-z"
                    type="range"
                    min={1.0}
                    max={4.75}
                    step={0.25}
                    value={spec.baseThickness}
                    onChange={(e) => updateField('baseThickness', parseFloat(e.target.value))}
                    className="cad-slider w-full"
                  />
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <label htmlFor="p-ring-h" className="text-slate-300">
                      Ring Relief Z
                    </label>
                    <span className="font-mono-tabular text-sky-300">{spec.ringHeight.toFixed(1)} mm</span>
                  </div>
                  <input
                    id="p-ring-h"
                    type="range"
                    min={1.5}
                    max={5.0}
                    step={0.5}
                    value={spec.ringHeight}
                    onChange={(e) => updateField('ringHeight', parseFloat(e.target.value))}
                    className="cad-slider w-full"
                  />
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <label htmlFor="p-gap-start" className="text-slate-300">
                      Ring Gap Start
                    </label>
                    <span className="font-mono-tabular text-sky-300">{spec.outerGapStartDeg.toFixed(1)}°</span>
                  </div>
                  <input
                    id="p-gap-start"
                    type="range"
                    min={0}
                    max={359}
                    step={1}
                    value={spec.outerGapStartDeg}
                    onChange={(e) => updateField('outerGapStartDeg', parseFloat(e.target.value))}
                    className="cad-slider w-full"
                  />
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <label htmlFor="p-gap-span" className="text-slate-300">
                      Ring Gap Span
                    </label>
                    <span className="font-mono-tabular text-sky-300">{spec.outerGapSpanDeg.toFixed(1)}°</span>
                  </div>
                  <input
                    id="p-gap-span"
                    type="range"
                    min={0}
                    max={60}
                    step={0.5}
                    value={spec.outerGapSpanDeg}
                    onChange={(e) => updateField('outerGapSpanDeg', parseFloat(e.target.value))}
                    className="cad-slider w-full"
                  />
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <label htmlFor="p-visor-span" className="text-slate-300">
                      Visor Tip X
                    </label>
                    <span className="font-mono-tabular text-sky-300">
                      +{(spec.bar.x1 + spec.bar.span + spec.bar.radius).toFixed(1)} mm
                    </span>
                  </div>
                  <input
                    id="p-visor-span"
                    type="range"
                    min={40}
                    max={115}
                    step={0.5}
                    value={spec.bar.span}
                    onChange={(e) => updateBarField('span', parseFloat(e.target.value))}
                    className="cad-slider w-full"
                  />
                </div>
              </div>
            )}

            {activeTab === 'export' && (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
                <div className="flex flex-col justify-between gap-3 md:col-span-5">
                  <div className="space-y-1 text-xs text-slate-300">
                    <div className="font-medium text-slate-100">Watertight ISO-10303-21 Faceted B-Rep</div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-slate-400 font-mono-tabular">
                      <span>{emblem.metrics.shellCount} CLOSED_SHELLs</span>
                      <span aria-hidden="true">·</span>
                      <span>{stepPreview ? stepPreview.entityCount.toLocaleString() : '—'} STEP entities</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {stepPreview ? `${(stepPreview.byteSize / 1024).toFixed(0)} KB` : '—'}
                      </span>
                    </div>
                    <div className="text-emerald-400 font-mono-tabular">
                      {emblem.metrics.isWatertight
                        ? 'Manifold verified: 0 open boundary edges'
                        : `Warning: ${emblem.metrics.openBoundaryEdges} open edges`}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={onDownloadStep}
                      className="flex items-center gap-1.5 rounded-md bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 whitespace-nowrap shrink-0 transition-colors hover:bg-sky-400 focus-visible:outline-2 focus-visible:outline-sky-300"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download STEP</span>
                    </button>
                    <button
                      type="button"
                      onClick={onDownloadStl}
                      className="flex items-center gap-1.5 rounded-md border border-white/15 bg-white/[0.05] px-3.5 py-2 text-xs font-medium text-slate-100 whitespace-nowrap shrink-0 transition-colors hover:bg-white/[0.1] focus-visible:outline-2 focus-visible:outline-sky-400"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download Binary STL</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyStep}
                      className="flex items-center gap-1.5 rounded-md border border-white/15 bg-white/[0.03] px-3 py-2 text-xs font-medium text-slate-300 whitespace-nowrap shrink-0 transition-colors hover:bg-white/[0.08] focus-visible:outline-2 focus-visible:outline-sky-400"
                    >
                      {copiedStep ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{copiedStep ? 'Copied' : 'Copy STEP'}</span>
                    </button>
                  </div>
                </div>

                <div className="md:col-span-7">
                  <pre className="cad-scroll max-h-[116px] overflow-auto rounded-md border border-white/10 bg-[#0b0e13] p-2.5 text-[11px] leading-relaxed font-mono-tabular text-slate-300">
                    {stepPreview?.snippet}
                  </pre>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

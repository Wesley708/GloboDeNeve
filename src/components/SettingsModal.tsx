import { useState } from 'react';
import {
  Check,
  Gamepad2,
  Gauge,
  Gift,
  Globe,
  Home,
  Maximize,
  Minimize,
  Music,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { FESTIVE_PALETTE, WheelSlice } from '../types/roleta';
import { RoletaCameraMode, RoletaQualityMode } from '../three/RoletaViewport';

interface SettingsModalProps {
  open: boolean;
  cameraMode: RoletaCameraMode;
  onToggleDomeView: () => void;
  qualityMode: RoletaQualityMode;
  recommendedQuality: RoletaQualityMode;
  onChangeQualityMode: (mode: RoletaQualityMode) => void;
  volume: number;
  muted: boolean;
  onChangeVolume: (volume: number) => void;
  lookSensitivity: number;
  onChangeLookSensitivity: (sensitivity: number) => void;
  musicMuted: boolean;
  onToggleMusic: (muted: boolean) => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  slices: WheelSlice[];
  removeSortedItem: boolean;
  onClose: () => void;
  onUpdateSlices: (next: WheelSlice[]) => void;
  onRestoreDefaults: () => void;
  onToggleRemoveSortedItem: (next: boolean) => void;
}

type SettingsTab = 'geral' | 'premios' | 'controles';

export function SettingsModal({
  open,
  cameraMode,
  onToggleDomeView,
  qualityMode,
  recommendedQuality,
  onChangeQualityMode,
  volume,
  muted,
  onChangeVolume,
  lookSensitivity,
  onChangeLookSensitivity,
  musicMuted,
  onToggleMusic,
  isFullscreen,
  onToggleFullscreen,
  slices,
  removeSortedItem,
  onClose,
  onUpdateSlices,
  onRestoreDefaults,
  onToggleRemoveSortedItem,
}: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>('premios');
  const [newLabel, setNewLabel] = useState('');

  if (!open) return null;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newLabel.trim();
    if (!trimmed) return;
    const paletteItem = FESTIVE_PALETTE[slices.length % FESTIVE_PALETTE.length];
    onUpdateSlices([
      ...slices,
      {
        id: `item-${Date.now()}`,
        label: trimmed,
        color: paletteItem.bg,
        textColor: paletteItem.text,
      },
    ]);
    setNewLabel('');
  };

  const handleRemove = (id: string) => {
    if (slices.length <= 2) return;
    onUpdateSlices(slices.filter((s) => s.id !== id));
  };

  const insideControls = [
    { label: 'Andar pela vila', keys: 'W A S D / Setas' },
    { label: 'Correr', keys: 'Shift' },
    { label: 'Pular', keys: 'Espaço' },
    { label: 'Atirar bola de neve', keys: 'Clique Esq.' },
    { label: 'Fechar prêmio aberto', keys: 'Clique / Esc / Bola de neve' },
    { label: 'Sair do domo', keys: 'Q' },
    { label: 'Tela cheia', keys: 'E' },
  ];

  const outsideControls = [
    { label: 'Girar câmera e zoom', keys: 'Arrastar / Scroll' },
    { label: 'Chacoalhar o globo', keys: 'Botão Dir. / Espaço' },
    { label: 'Girar a roleta', keys: 'Clique no centro' },
    { label: 'Entrar no domo', keys: 'Q' },
    { label: 'Tela cheia', keys: 'E' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/52 select-none overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="roleta-natalina-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      {/* Main Translucent Midnight-Pine Sheet (no backdrop-blur to keep WebGL smooth) */}
      <div className="relative my-auto w-full max-w-2xl rounded-3xl border border-amber-300/45 bg-gradient-to-b from-[#0b1f2b]/84 via-[#081720]/86 to-[#061219]/88 text-slate-100 shadow-[0_24px_64px_rgba(0,0,0,0.72),inset_0_1px_0_rgba(253,224,71,0.22)] overflow-hidden">
        {/* Subtle Gold Hairline Accent along top edge */}
        <div className="h-[2px] w-full bg-gradient-to-r from-transparent via-amber-300/75 to-transparent" />

        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 pt-5 pb-4 sm:px-7">
          <div className="min-w-0">
            <h2
              id="roleta-natalina-title"
              className="font-serif text-xl sm:text-2xl font-bold tracking-wide text-amber-100"
            >
              Roleta Natalina
            </h2>
            <p className="mt-0.5 text-xs sm:text-sm text-slate-300/85">
              Personalize a vila, os gráficos e os prêmios
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar menu"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-amber-300/40 bg-white/5 text-amber-100 transition-colors hover:border-amber-300/80 hover:bg-white/12 focus-visible:outline-2 focus-visible:outline-amber-300 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Clean Segmented Navigation Tabs */}
        <div className="px-5 sm:px-7 pb-4 border-b border-white/10">
          <div
            role="tablist"
            aria-label="Seções do menu"
            className="grid grid-cols-3 gap-1.5 rounded-xl bg-black/30 p-1 border border-white/10"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'premios'}
              onClick={() => setActiveTab('premios')}
              className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                activeTab === 'premios'
                  ? 'bg-[#7c1616] text-amber-50 shadow-sm border border-amber-300/50'
                  : 'text-slate-300 hover:text-white hover:bg-white/5 border border-transparent'
              }`}
            >
              <Trophy className="h-4 w-4 shrink-0" />
              <span>
                Prêmios <span className="font-mono tabular-nums opacity-80">({slices.length})</span>
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'geral'}
              onClick={() => setActiveTab('geral')}
              className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                activeTab === 'geral'
                  ? 'bg-[#7c1616] text-amber-50 shadow-sm border border-amber-300/50'
                  : 'text-slate-300 hover:text-white hover:bg-white/5 border border-transparent'
              }`}
            >
              <SlidersHorizontal className="h-4 w-4 shrink-0" />
              <span>Ajustes</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'controles'}
              onClick={() => setActiveTab('controles')}
              className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                activeTab === 'controles'
                  ? 'bg-[#7c1616] text-amber-50 shadow-sm border border-amber-300/50'
                  : 'text-slate-300 hover:text-white hover:bg-white/5 border border-transparent'
              }`}
            >
              <Gamepad2 className="h-4 w-4 shrink-0" />
              <span>Controles</span>
            </button>
          </div>
        </div>

        {/* Tab Body */}
        <div className="px-5 py-5 sm:px-7 sm:py-6 max-h-[62vh] overflow-y-auto">
          {/* ============================================================== */}
          {/* TAB 1: AJUSTES                                                 */}
          {/* ============================================================== */}
          {activeTab === 'geral' && (
            <div className="space-y-6">
              {/* Camera Mode */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-5 border-b border-white/10">
                <div>
                  <div className="text-sm font-semibold text-white">Visão da câmera</div>
                  <p className="mt-0.5 text-xs text-slate-300/80">
                    Explore a vila por dentro ou admire o globo por fora
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-black/30 p-1 border border-white/10 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (cameraMode !== 'outside') onToggleDomeView();
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      cameraMode === 'outside'
                        ? 'bg-amber-400/20 text-amber-100 border border-amber-300/60'
                        : 'text-slate-300 hover:text-white border border-transparent'
                    }`}
                  >
                    <Globe className="h-3.5 w-3.5" />
                    <span>Fora (360°)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (cameraMode !== 'firstPerson') onToggleDomeView();
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      cameraMode === 'firstPerson'
                        ? 'bg-amber-400/20 text-amber-100 border border-amber-300/60'
                        : 'text-slate-300 hover:text-white border border-transparent'
                    }`}
                  >
                    <Home className="h-3.5 w-3.5" />
                    <span>Dentro</span>
                  </button>
                </div>
              </div>

              {/* Fullscreen Mode */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-5 border-b border-white/10">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-white">Modo tela cheia</span>
                    <kbd className="rounded border border-amber-300/40 bg-black/40 px-1.5 py-0.5 font-mono text-[10px] text-amber-200">
                      Atalho: E
                    </kbd>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-300/80">
                    Expanda o visual da vila para ocupar toda a tela do dispositivo
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onToggleFullscreen}
                  className={`flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer border shrink-0 ${
                    isFullscreen
                      ? 'bg-amber-400/20 text-amber-100 border-amber-300/60 hover:bg-amber-400/30'
                      : 'bg-white/5 text-slate-200 border-white/10 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {isFullscreen ? (
                    <>
                      <Minimize className="h-3.5 w-3.5 text-amber-300" />
                      <span>Sair da tela cheia</span>
                    </>
                  ) : (
                    <>
                      <Maximize className="h-3.5 w-3.5 text-amber-300" />
                      <span>Ativar tela cheia</span>
                    </>
                  )}
                </button>
              </div>

              {/* Graphics Quality */}
              <div className="flex flex-col gap-3 pb-5 border-b border-white/10">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-white">Qualidade gráfica</span>
                      {qualityMode === recommendedQuality ? (
                        <span className="text-[11px] font-medium text-emerald-300/90">
                          Ideal para este aparelho
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onChangeQualityMode(recommendedQuality)}
                          className="text-[11px] font-medium text-amber-200/90 underline decoration-amber-300/40 underline-offset-2 hover:text-amber-100 cursor-pointer"
                        >
                          Usar ideal ({recommendedQuality === 'medium' ? 'Médio' : 'Alto'})
                        </button>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-300/80">
                      {qualityMode === 'medium'
                        ? 'Médio: equilíbrio entre beleza e fluidez'
                        : 'Alto: iluminação, partículas e detalhes originais completos'}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-black/30 p-1 border border-white/10 shrink-0">
                    <button
                      type="button"
                      onClick={() => onChangeQualityMode('medium')}
                      className={`rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                        qualityMode === 'medium'
                          ? 'bg-amber-400/20 text-amber-100 border border-amber-300/60'
                          : 'text-slate-300 hover:text-white border border-transparent'
                      }`}
                    >
                      Médio{recommendedQuality === 'medium' ? ' *' : ''}
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeQualityMode('high')}
                      className={`rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                        qualityMode === 'high'
                          ? 'bg-amber-400/20 text-amber-100 border border-amber-300/60'
                          : 'text-slate-300 hover:text-white border border-transparent'
                      }`}
                    >
                      Alto{recommendedQuality === 'high' ? ' *' : ''}
                    </button>
                  </div>
                </div>
              </div>

              {/* Screen / Camera Sensitivity */}
              <div className="flex flex-col gap-3 pb-5 border-b border-white/10">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/5 border border-white/10 text-amber-200">
                      <Gauge className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <label htmlFor="sensitivity-slider" className="text-sm font-semibold text-white">
                          Sensibilidade da tela
                        </label>
                        {Math.abs(lookSensitivity - 1.0) > 0.01 && (
                          <button
                            type="button"
                            onClick={() => onChangeLookSensitivity(1.0)}
                            className="text-[11px] font-medium text-amber-200/90 underline decoration-amber-300/40 underline-offset-2 hover:text-amber-100 cursor-pointer"
                          >
                            Padrão (100%)
                          </button>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-300/80">
                        Velocidade ao girar o globo ou olhar ao redor
                      </p>
                    </div>
                  </div>
                  <span className="min-w-[3.25rem] rounded-lg border border-white/10 bg-black/30 px-2.5 py-1 text-center font-mono text-xs font-semibold tabular-nums text-amber-200">
                    {Math.round(lookSensitivity * 100)}%
                  </span>
                </div>
                <input
                  id="sensitivity-slider"
                  type="range"
                  min={0.25}
                  max={2.5}
                  step={0.05}
                  value={lookSensitivity}
                  onChange={(e) => onChangeLookSensitivity(parseFloat(e.target.value))}
                  aria-label="Sensibilidade da tela"
                  className="h-2 w-full cursor-pointer rounded-lg bg-black/45 accent-amber-400 touch-pan-y"
                />
              </div>

              {/* Master Volume */}
              <div className="flex flex-col gap-3 pb-5 border-b border-white/10">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/5 border border-white/10 text-amber-200">
                      {muted || volume <= 0.001 ? (
                        <VolumeX className="h-4 w-4" />
                      ) : (
                        <Volume2 className="h-4 w-4" />
                      )}
                    </div>
                    <div>
                      <label htmlFor="volume-slider" className="text-sm font-semibold text-white">
                        Volume geral
                      </label>
                      <p className="mt-0.5 text-xs text-slate-300/80">
                        Som da vila, efeitos da roleta e música ambiente
                      </p>
                    </div>
                  </div>
                  <span className="min-w-[3.25rem] rounded-lg border border-white/10 bg-black/30 px-2.5 py-1 text-center font-mono text-xs font-semibold tabular-nums text-amber-200">
                    {muted ? '0%' : `${Math.round(volume * 100)}%`}
                  </span>
                </div>
                <input
                  id="volume-slider"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={muted ? 0 : volume}
                  onChange={(e) => onChangeVolume(parseFloat(e.target.value))}
                  aria-label="Volume geral"
                  className="h-2 w-full cursor-pointer rounded-lg bg-black/45 accent-amber-400 touch-pan-y"
                />
              </div>

              {/* Background Music */}
              <div className="flex items-center justify-between gap-4 pb-5 border-b border-white/10">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/5 border border-white/10 text-amber-200">
                    {musicMuted ? <VolumeX className="h-4 w-4" /> : <Music className="h-4 w-4" />}
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-white">Música natalina</div>
                    <p className="mt-0.5 text-xs text-slate-300/80">
                      Melodia ambiente da vila de inverno
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={!musicMuted}
                  onClick={() => onToggleMusic(!musicMuted)}
                  className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
                    !musicMuted
                      ? 'border-amber-300/80 bg-amber-400/85'
                      : 'border-white/20 bg-black/40'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                      !musicMuted ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* Quiet Tip */}
              <p className="text-xs leading-relaxed text-slate-300/85">
                Dica rápida: dentro do domo, mire no botão dourado da roleta e jogue uma bola de neve para girar; do lado de fora, clique na roleta para girar ou chacoalhe o globo.
              </p>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 2: PRÊMIOS                                                 */}
          {/* ============================================================== */}
          {activeTab === 'premios' && (
            <div className="space-y-4">
              {/* Add Prize Form */}
              <form onSubmit={handleAdd} className="flex items-center gap-2">
                <input
                  type="text"
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  placeholder="Adicionar novo prêmio..."
                  maxLength={60}
                  className="h-10 flex-1 rounded-xl border border-white/15 bg-black/35 px-3.5 text-sm text-white placeholder:text-slate-400 focus:border-amber-300/80 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!newLabel.trim()}
                  className="flex h-10 items-center gap-1.5 rounded-xl border border-amber-300/60 bg-[#7c1616] px-4 text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-[#991b1b] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="h-4 w-4 text-amber-200" />
                  <span>Adicionar</span>
                </button>
              </form>

              {/* Remove After Spin Toggle */}
              <div className="flex items-center justify-between gap-4 py-2 border-b border-white/10">
                <span className="text-xs sm:text-sm text-slate-200">
                  Remover prêmio da roleta após sorteado
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={removeSortedItem}
                  onClick={() => onToggleRemoveSortedItem(!removeSortedItem)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
                    removeSortedItem
                      ? 'border-amber-300/80 bg-amber-400/85'
                      : 'border-white/20 bg-black/40'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                      removeSortedItem ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* Clean Hairline-Divided Prize List */}
              <div className="max-h-60 overflow-y-auto divide-y divide-white/10 pr-1">
                {slices.map((slice, idx) => (
                  <div
                    key={slice.id}
                    className="flex items-center justify-between gap-3 py-2.5 text-sm"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="w-6 shrink-0 font-mono text-xs tabular-nums text-amber-200/75">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span
                        className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/50"
                        style={{ backgroundColor: slice.color }}
                      />
                      <span className="truncate font-medium text-white">{slice.label}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemove(slice.id)}
                      disabled={slices.length <= 2}
                      title={slices.length <= 2 ? 'Mínimo de 2 prêmios' : 'Remover prêmio'}
                      aria-label={`Remover ${slice.label}`}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-red-500/15 hover:text-red-300 disabled:opacity-25 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Restore Defaults */}
              <div className="flex items-center justify-between pt-1 text-xs text-slate-400">
                <span>Mínimo de 2 prêmios na roleta</span>
                <button
                  type="button"
                  onClick={onRestoreDefaults}
                  className="inline-flex items-center gap-1.5 font-medium text-amber-200/90 hover:text-amber-100 transition-colors cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Restaurar padrão</span>
                </button>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 3: CONTROLES                                               */}
          {/* ============================================================== */}
          {activeTab === 'controles' && (
            <div className="space-y-6">
              <div>
                <div className="mb-2.5 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-amber-200">
                    Dentro do domo (1ª pessoa)
                  </h3>
                  {cameraMode === 'firstPerson' && (
                    <span className="text-xs font-medium text-emerald-300">Em uso</span>
                  )}
                </div>
                <div className="divide-y divide-white/10">
                  {insideControls.map((item) => (
                    <div
                      key={item.label}
                      className="flex items-center justify-between gap-4 py-2 text-xs sm:text-sm"
                    >
                      <span className="text-slate-200">{item.label}</span>
                      <kbd className="rounded-md border border-white/15 bg-black/35 px-2.5 py-1 font-mono text-xs text-amber-100 whitespace-nowrap">
                        {item.keys}
                      </kbd>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-white/15">
                <div className="mb-2.5 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-amber-200">
                    Fora do domo (Visão 360°)
                  </h3>
                  {cameraMode === 'outside' && (
                    <span className="text-xs font-medium text-emerald-300">Em uso</span>
                  )}
                </div>
                <div className="divide-y divide-white/10">
                  {outsideControls.map((item) => (
                    <div
                      key={item.label}
                      className="flex items-center justify-between gap-4 py-2 text-xs sm:text-sm"
                    >
                      <span className="text-slate-200">{item.label}</span>
                      <kbd className="rounded-md border border-white/15 bg-black/35 px-2.5 py-1 font-mono text-xs text-amber-100 whitespace-nowrap">
                        {item.keys}
                      </kbd>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Clean Footer */}
        <div className="flex items-center justify-between gap-4 border-t border-white/10 bg-black/20 px-5 py-4 sm:px-7">
          <div className="flex items-center gap-2 text-xs text-slate-300/80">
            <Gift className="h-4 w-4 text-amber-300/85 shrink-0" />
            <span className="truncate">Alterações aplicadas na hora</span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-10 items-center gap-2 rounded-full border border-amber-300/75 bg-gradient-to-r from-[#7c1616] to-[#991b1b] px-6 text-xs sm:text-sm font-semibold text-white shadow-md transition-all hover:brightness-110 active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Check className="h-4 w-4 text-amber-200" />
            <span>Voltar à cena</span>
          </button>
        </div>
      </div>
    </div>
  );
}

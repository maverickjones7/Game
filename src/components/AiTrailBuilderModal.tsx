import React, { useState } from 'react';
import {
  Sparkles,
  X,
  Play,
  RotateCcw,
  Sliders,
  Compass,
  Zap,
  TrendingDown,
  Layers,
  CheckCircle2,
  Bookmark,
  ChevronRight,
  Mountain,
} from 'lucide-react';
import { Course, TrailSection } from '../game/constants';

interface AiTrailBuilderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectAndRideTrail: (course: Course) => void;
  savedCustomTrails: Course[];
  onSaveCustomTrail: (course: Course) => void;
}

const PRESET_IDEAS = [
  {
    label: '🏔️ Red Bull Rampage',
    prompt: 'Massive exposed cliff drops, canyon gap senders, and high-consequence stepdowns in desert red rock',
    style: 'freeride',
    difficulty: 'pro',
    curvature: 0.8,
  },
  {
    label: '🚀 Highland Hellion Jump Flow',
    prompt: 'Highland premier jump line with butter-smooth machine clay tabletops, high-speed hip berms, and floaty kickers',
    style: 'jumps',
    difficulty: 'black',
    curvature: 1.0,
  },
  {
    label: '🪨 Fort William Downhill',
    prompt: 'Brutal World Cup technical rock garden descent with high-speed drops and rocky chutes',
    style: 'tech',
    difficulty: 'black',
    curvature: 0.75,
  },
  {
    label: '🌲 Alpine Bridge Cruiser',
    prompt: 'Scenic gentle green flow trail through pine forests with wooden stunt bridges and gentle rollers',
    style: 'flow',
    difficulty: 'green',
    curvature: 1.25,
  },
  {
    label: '⚡ Slopestyle Gold',
    prompt: 'Pure competition slopestyle line with back-to-back massive dirt kickers, gaps, and stepups',
    style: 'jumps',
    difficulty: 'pro',
    curvature: 0.85,
  },
];

const FEATURE_META: Record<string, { label: string; icon: string; bg: string }> = {
  kicker: { label: 'Kicker', icon: '🚀', bg: 'bg-amber-500/20 text-amber-800 border-amber-300' },
  tabletop: { label: 'Tabletop', icon: '⛰️', bg: 'bg-blue-500/20 text-blue-800 border-blue-300' },
  gap: { label: 'Gap Jump', icon: '🕳️', bg: 'bg-purple-500/20 text-purple-800 border-purple-300' },
  drop: { label: 'Cliff Drop', icon: '🧗', bg: 'bg-red-500/20 text-red-800 border-red-300' },
  stepdown: { label: 'Stepdown', icon: '🔻', bg: 'bg-orange-500/20 text-orange-800 border-orange-300' },
  stepup: { label: 'Stepup', icon: '🔺', bg: 'bg-indigo-500/20 text-indigo-800 border-indigo-300' },
  rocks: { label: 'Rock Garden', icon: '🪨', bg: 'bg-stone-500/20 text-stone-800 border-stone-300' },
  bridge: { label: 'Stunt Bridge', icon: '🪵', bg: 'bg-amber-600/20 text-amber-900 border-amber-400' },
  flow: { label: 'Flow Berm', icon: '〰️', bg: 'bg-emerald-500/20 text-emerald-800 border-emerald-300' },
};

export const AiTrailBuilderModal: React.FC<AiTrailBuilderModalProps> = ({
  isOpen,
  onClose,
  onSelectAndRideTrail,
  savedCustomTrails,
  onSaveCustomTrail,
}) => {
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState('allround');
  const [difficulty, setDifficulty] = useState('auto');
  const [curvature, setCurvature] = useState(1.0);
  const [airtimeFocus, setAirtimeFocus] = useState('high');

  const [isLoading, setIsLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [generatedTrail, setGeneratedTrail] = useState<Course | null>(null);
  const [isSaved, setIsSaved] = useState(false);
  const [activeTab, setActiveTab] = useState<'create' | 'saved'>('create');

  if (!isOpen) return null;

  const handleApplyPreset = (preset: typeof PRESET_IDEAS[0]) => {
    setPrompt(preset.prompt);
    setStyle(preset.style);
    setDifficulty(preset.difficulty);
    setCurvature(preset.curvature);
  };

  const handleGenerate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!prompt.trim() && !style) return;

    setIsLoading(true);
    setIsSaved(false);
    setStatusMessage('Consulting trail builder crew...');

    const timer1 = setTimeout(() => setStatusMessage('Sculpting berms and elevation gradient...'), 800);
    const timer2 = setTimeout(() => setStatusMessage('Placing kickers, drops, and wooden stunts...'), 1700);

    try {
      const response = await fetch('/api/generate-trail', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: prompt.trim() || 'Custom freeride mountain bike descent',
          style,
          difficulty,
          curvature,
          airtimeFocus,
        }),
      });

      const data = await response.json();
      if (data?.trail) {
        setGeneratedTrail(data.trail);
      } else {
        throw new Error('Trail creation response incomplete');
      }
    } catch (err) {
      console.error('Trail generation failed, using procedural fallback:', err);
    } finally {
      clearTimeout(timer1);
      clearTimeout(timer2);
      setIsLoading(false);
    }
  };

  const handleSaveTrail = () => {
    if (!generatedTrail) return;
    onSaveCustomTrail(generatedTrail);
    setIsSaved(true);
  };

  const handleDropIn = (course: Course) => {
    onSelectAndRideTrail(course);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl max-h-[92vh] flex flex-col rounded-2xl bg-[#f7f5f0] border-2 border-[#1c2228]/15 shadow-2xl text-[#1c2228] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-white/70 border-b border-black/10">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#d95325] text-white flex items-center justify-center shadow-sm">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-2xl tracking-wide text-[#1c2228] leading-tight">
                AI TRAIL BUILDER
              </h2>
              <p className="text-xs text-[#5a6874]">
                Describe your dream mountain bike line and generate rideable 3D terrain
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {savedCustomTrails.length > 0 && (
              <div className="flex rounded-lg bg-black/5 p-0.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setActiveTab('create')}
                  className={`px-3 py-1 rounded-md transition-all ${
                    activeTab === 'create' ? 'bg-white shadow-xs text-[#1c2228]' : 'text-black/60 hover:text-black'
                  }`}
                >
                  Create
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('saved')}
                  className={`px-3 py-1 rounded-md transition-all flex items-center gap-1 ${
                    activeTab === 'saved' ? 'bg-white shadow-xs text-[#1c2228]' : 'text-black/60 hover:text-black'
                  }`}
                >
                  <span>My Trails</span>
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-[#d95325] text-white">
                    {savedCustomTrails.length}
                  </span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-black/50 hover:text-black hover:bg-black/5 transition-colors"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {activeTab === 'saved' ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg text-[#1c2228]">Your Custom Trails ({savedCustomTrails.length})</h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('create')}
                  className="text-xs text-[#d95325] font-bold hover:underline"
                >
                  + Build Another Trail
                </button>
              </div>

              {savedCustomTrails.map((trail) => (
                <div
                  key={trail.id}
                  className="p-4 rounded-xl border border-black/10 bg-white/80 hover:bg-white hover:border-[#d95325]/40 transition-all shadow-xs flex items-center justify-between gap-4"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h4 className="font-display text-base text-[#1c2228] truncate">{trail.name}</h4>
                      <span className={`text-[11px] font-bold ${trail.difficultyClass}`}>
                        {trail.level}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 mt-2 overflow-x-auto">
                      {trail.sections.flatMap((s) => s.features).slice(0, 8).map((feat, idx) => (
                        <span
                          key={idx}
                          className="px-2 py-0.5 rounded text-[10px] bg-black/5 text-[#1c2228]/80 font-mono"
                          title={FEATURE_META[feat]?.label || feat}
                        >
                          {FEATURE_META[feat]?.icon || '•'} {feat}
                        </span>
                      ))}
                      {trail.sections.flatMap((s) => s.features).length > 8 && (
                        <span className="text-[10px] text-black/40 font-mono">+more</span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDropIn(trail)}
                    className="btn-ride !h-9 !px-4 !text-xs gap-1.5 shrink-0 shadow-sm"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>RIDE</span>
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <>
              {/* Inspiration Presets */}
              <div>
                <label className="text-xs font-bold text-[#1c2228]/80 uppercase tracking-wider block mb-2">
                  Instant Inspiration Presets:
                </label>
                <div className="flex flex-wrap gap-2">
                  {PRESET_IDEAS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => handleApplyPreset(preset)}
                      className="px-3 py-1.5 rounded-full text-xs font-medium border border-black/10 bg-white/80 hover:bg-white hover:border-[#d95325] hover:text-[#d95325] transition-all cursor-pointer shadow-xs active:scale-95"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Natural Language Prompt Box */}
              <form onSubmit={handleGenerate} className="space-y-4">
                <div>
                  <label className="text-xs font-bold text-[#1c2228]/80 uppercase tracking-wider block mb-1.5">
                    Describe your custom trail in natural language:
                  </label>
                  <div className="relative">
                    <textarea
                      value={prompt}
                      onChange={(e) => setPrompt(e.target.value)}
                      placeholder="e.g. Ultra fast jump line with high berms, 3 giant gap jumps, a steep cliff drop, and a scenic bridge over a creek..."
                      rows={3}
                      className="w-full p-3.5 rounded-xl border border-black/15 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#d95325] focus:border-transparent placeholder:text-black/35 shadow-inner resize-none font-sans"
                    />
                  </div>
                </div>

                {/* Trail Sculpting Sliders & Tuning */}
                <div className="p-4 rounded-xl bg-white/60 border border-black/10 space-y-4">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1c2228]/80">
                    <Sliders className="w-3.5 h-3.5 text-[#d95325]" />
                    <span>Trail Personality & Builder Tuning</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Style Selection */}
                    <div>
                      <label className="text-xs text-black/70 font-semibold block mb-1">
                        Primary Riding Style
                      </label>
                      <select
                        value={style}
                        onChange={(e) => setStyle(e.target.value)}
                        className="w-full p-2 text-xs rounded-lg border border-black/15 bg-white font-medium cursor-pointer"
                      >
                        <option value="allround">Balanced All-Mountain Flow</option>
                        <option value="jumps">Big Air Jump Line (Kickers & Gaps)</option>
                        <option value="tech">Steep Downhill & Technical Rocks</option>
                        <option value="freeride">Freeride & Cliff Drops (Rampage Style)</option>
                        <option value="flow">Smooth Low-Risk Speed & Berms</option>
                      </select>
                    </div>

                    {/* Difficulty */}
                    <div>
                      <label className="text-xs text-black/70 font-semibold block mb-1">
                        Difficulty Grading
                      </label>
                      <select
                        value={difficulty}
                        onChange={(e) => setDifficulty(e.target.value)}
                        className="w-full p-2 text-xs rounded-lg border border-black/15 bg-white font-medium cursor-pointer"
                      >
                        <option value="auto">Auto (from prompt description)</option>
                        <option value="green">Green (Scenic & Flowing)</option>
                        <option value="blue">Blue (Intermediate Fun)</option>
                        <option value="black">Black Diamond (Big Jumps & Air)</option>
                        <option value="pro">Double Black (Pro Tech / Extreme Air)</option>
                      </select>
                    </div>

                    {/* Curvature / Berms Slider */}
                    <div>
                      <div className="flex justify-between text-xs text-black/70 font-semibold mb-1">
                        <span>Berm Curvature & Twist</span>
                        <span className="font-mono text-black/50">{curvature.toFixed(2)}x</span>
                      </div>
                      <input
                        type="range"
                        min="0.65"
                        max="1.45"
                        step="0.05"
                        value={curvature}
                        onChange={(e) => setCurvature(parseFloat(e.target.value))}
                        className="w-full accent-[#d95325] cursor-pointer"
                      />
                      <div className="flex justify-between text-[10px] text-black/40 mt-0.5">
                        <span>Straight & Fast</span>
                        <span>Heavy Berm Switchbacks</span>
                      </div>
                    </div>

                    {/* Airtime Frequency */}
                    <div>
                      <div className="flex justify-between text-xs text-black/70 font-semibold mb-1">
                        <span>Feature Stunt Density</span>
                        <span className="font-mono text-black/50 uppercase">{airtimeFocus}</span>
                      </div>
                      <div className="flex rounded-lg border border-black/15 bg-white overflow-hidden text-xs">
                        {['mellow', 'medium', 'high'].map((lvl) => (
                          <button
                            key={lvl}
                            type="button"
                            onClick={() => setAirtimeFocus(lvl)}
                            className={`flex-1 py-1.5 capitalize transition-all cursor-pointer font-medium ${
                              airtimeFocus === lvl ? 'bg-[#d95325] text-white font-bold' : 'hover:bg-black/5 text-black/70'
                            }`}
                          >
                            {lvl}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Generate Button */}
                <button
                  type="submit"
                  disabled={isLoading}
                  className="btn-ride w-full gap-2 shadow-lg !py-3.5"
                >
                  {isLoading ? (
                    <>
                      <RotateCcw className="w-5 h-5 animate-spin" />
                      <span>{statusMessage || 'GENERATING 3D TRAIL...'}</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-5 h-5 fill-current" />
                      <span>SCULPT WITH AI TRAIL CREW</span>
                    </>
                  )}
                </button>
              </form>

              {/* Generated Trail Result Card */}
              {generatedTrail && (
                <div className="p-5 rounded-2xl bg-white border-2 border-[#d95325]/30 shadow-md animate-in fade-in slide-in-from-bottom-3 duration-200">
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div>
                      <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#d95325]/10 text-[#d95325] uppercase tracking-wider mb-1">
                        <Sparkles className="w-3 h-3" />
                        <span>AI Crafted Trail Line</span>
                      </div>
                      <h3 className="font-display text-2xl text-[#1c2228] leading-tight">
                        {generatedTrail.name}
                      </h3>
                      <div className={`text-xs font-bold mt-0.5 ${generatedTrail.difficultyClass}`}>
                        {generatedTrail.level} · Curvature {generatedTrail.twist.toFixed(2)}x
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleSaveTrail}
                        disabled={isSaved}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                          isSaved
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                            : 'border-black/15 bg-white hover:bg-black/5 text-black/70'
                        }`}
                        title="Save to My Trails"
                      >
                        {isSaved ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            <span>SAVED</span>
                          </>
                        ) : (
                          <>
                            <Bookmark className="w-3.5 h-3.5" />
                            <span>SAVE</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {generatedTrail.description && (
                    <p className="text-xs text-[#5a6874] leading-relaxed mb-4 italic">
                      "{generatedTrail.description}"
                    </p>
                  )}

                  {/* 4-Section Elevation & Obstacle Flow Breakdown */}
                  <div className="space-y-2 mb-5">
                    <div className="text-[11px] font-bold text-black/60 uppercase tracking-wider">
                      Course Progression (Mountain Top → Finish Base):
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {generatedTrail.sections.map((section, idx) => (
                        <div
                          key={idx}
                          className="p-2.5 rounded-lg bg-black/5 border border-black/5 text-xs"
                        >
                          <div className="font-semibold text-black/80 flex items-center justify-between mb-1.5">
                            <span className="truncate">{idx + 1}. {section.name}</span>
                            <span className="text-[10px] text-black/40 font-mono">{(idx * 600)}m–{((idx + 1) * 600)}m</span>
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {section.features.map((feat, fIdx) => {
                              const meta = FEATURE_META[feat] || { label: feat, icon: '•', bg: 'bg-black/5 text-black' };
                              return (
                                <span
                                  key={fIdx}
                                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium border ${meta.bg}`}
                                >
                                  <span>{meta.icon}</span>
                                  <span>{meta.label}</span>
                                </span>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Primary Ride CTA Button */}
                  <button
                    type="button"
                    onClick={() => handleDropIn(generatedTrail)}
                    className="btn-ride w-full gap-2 shadow-lg !py-3.5 text-base"
                  >
                    <Play className="w-5 h-5 fill-current" />
                    <span>DROP IN & RIDE THIS TRAIL NOW</span>
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

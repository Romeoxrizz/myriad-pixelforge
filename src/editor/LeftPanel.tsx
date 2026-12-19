import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  ArrowRight,
  Check,
  Circle,
  Copy,
  Diamond,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  LoaderCircle,
  Minus,
  Palette,
  Pill,
  Plus,
  QrCode,
  Shapes,
  Shuffle,
  Sparkles,
  Square,
  Star,
  Trash2,
  Triangle,
  Type,
  UploadCloud,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import { randomSeed } from '../lib/color-tools';
import { TemplateArt } from '../components/TemplateArt';
import { AssetPanel } from './AssetPanel';
import { generateTemplates } from '../lib/template-gen';
import { COLLAGE_LAYOUTS } from '../lib/layouts';
import {
  BACKGROUND_GROUPS,
  BACKGROUNDS,
  FILL_SWATCHES,
  FONT_OPTIONS,
  SIZE_PRESETS,
  SWATCHES,
} from '../lib/presets';
import { formatBytes, formatRelativeDate } from '../lib/project';
import { TEMPLATES, TEMPLATE_CATEGORIES, type TemplateCategory, type TemplateDef } from '../lib/templates';
import {
  AI_PROVIDERS,
  critiqueDesign,
  generateDesign,
  suggestPalette,
  type AiConfig,
  type GeneratedDesign,
  type PaletteSuggestion,
} from './ai';
import type { EditorEngine } from './engine';
import { StockPanel } from './StockPanel';
import type { EditorSnapshot, ProjectSummary } from './types';

export type LeftTab = 'templates' | 'elements' | 'text' | 'uploads' | 'backgrounds' | 'brand' | 'assets' | 'projects' | 'ai';

interface LeftPanelProps {
  snapshot: EditorSnapshot;
  engine: EditorEngine;
  tab: LeftTab;
  onTab: (tab: LeftTab) => void;
  projects: ProjectSummary[];
  onUseTemplate: (id: string) => void;
  onUseGeneratedTemplate: (template: TemplateDef) => void;
  onOpenProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
  onDuplicateProject: (id: string) => void;
  onNewProject: () => void;
  onUploadFiles: (files: FileList | File[]) => void;
  aiConfig: AiConfig;
  onAiConfig: (config: AiConfig) => void;
  onToast: (message: string, tone?: 'info' | 'error') => void;
  onCloseMobile?: () => void;
}

const TABS: { id: LeftTab; label: string; icon: typeof LayoutTemplate; hint: string; sub: string }[] = [
  { id: 'templates', label: 'Templates', icon: LayoutTemplate, hint: 'Templates — fresh starting points', sub: 'Open a new project from an original, layered design.' },
  { id: 'elements', label: 'Elements', icon: Shapes, hint: 'Elements — shapes & lines', sub: 'Drop in shapes, then move, restyle and layer them.' },
  { id: 'text', label: 'Text', icon: Type, hint: 'Text — add type', sub: 'Start with a role. Every text layer stays editable.' },
  { id: 'uploads', label: 'Uploads', icon: ImageIcon, hint: 'Uploads — your images', sub: 'Images are stored in this project only, inside your browser.' },
  { id: 'backgrounds', label: 'Backgrounds', icon: Palette, hint: 'Backgrounds — solids & gradients', sub: 'Set the artboard mood. Gradients are saved as editable project data.' },
  { id: 'brand', label: 'Brand', icon: Layers, hint: 'Brand kit — colours & type', sub: 'Keep your palette and font pairing one click away.' },
  { id: 'assets', label: 'Assets', icon: QrCode, hint: 'Asset Studio — QR codes, barcodes, palettes, gradients & patterns', sub: 'Generate QR codes, barcodes, palettes, gradients and patterns — then drop them on the canvas.' },
  { id: 'projects', label: 'Projects', icon: FolderOpen, hint: 'Projects — saved locally', sub: 'Everything here lives in this browser. No cloud account, no lock-in.' },
  { id: 'ai', label: 'AI Studio', icon: Sparkles, hint: 'AI Studio — optional copilot', sub: 'Bring your own OpenAI-compatible endpoint. Off unless you configure it.' },
];

const SHAPE_ITEMS = [
  { kind: 'rect' as const, label: 'Rectangle', icon: Square, color: '#ff6a3d' },
  { kind: 'ellipse' as const, label: 'Ellipse', icon: Circle, color: '#4d7cff' },
  { kind: 'pill' as const, label: 'Pill', icon: Pill, color: '#f4efe5', width: 400, height: 120 },
  { kind: 'triangle' as const, label: 'Triangle', icon: Triangle, color: '#d7ff4f', width: 300, height: 270 },
  { kind: 'diamond' as const, label: 'Diamond', icon: Diamond, color: '#f6c9c0', width: 260, height: 260 },
  { kind: 'star' as const, label: 'Star', icon: Star, color: '#e7b44a', width: 300, height: 300 },
  { kind: 'burst' as const, label: 'Burst', icon: Zap, color: '#ff6a3d', width: 320, height: 320 },
  { kind: 'arrow' as const, label: 'Arrow', icon: ArrowRight, color: '#4d7cff', width: 380, height: 190 },
  { kind: 'rect' as const, label: 'Soft card', icon: Square, color: '#f6c9c0', width: 360, height: 240 },
  { kind: 'ellipse' as const, label: 'Sun', icon: Circle, color: '#d7ff4f', width: 260, height: 260 },
  { kind: 'line' as const, label: 'Rule', icon: Minus, color: '#0b0b0e', width: 360, height: 0 },
  { kind: 'rect' as const, label: 'Ink block', icon: Square, color: '#0b0b0e', width: 320, height: 200 },
  { kind: 'ellipse' as const, label: 'Orb', icon: Circle, color: '#ff6a3d', width: 340, height: 340 },
  { kind: 'rect' as const, label: 'Paper slip', icon: Square, color: '#f4efe5', width: 420, height: 150 },
  { kind: 'ellipse' as const, label: 'Blue dot', icon: Circle, color: '#4d7cff', width: 180, height: 180 },
  { kind: 'line' as const, label: 'Thick rule', icon: Minus, color: '#ff6a3d', width: 480, height: 0 },
  { kind: 'rect' as const, label: 'Lime block', icon: Square, color: '#d7ff4f', width: 280, height: 280 },
];

export function LeftPanel(props: LeftPanelProps) {
  const { snapshot, engine, tab, onTab, onCloseMobile } = props;
  const active = TABS.find((item) => item.id === tab) ?? TABS[0];
  return (
    <aside className="left-panel" aria-label="Design resources">
      <nav className="tool-rail" aria-label="Panels">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={tab === item.id ? 'active' : ''}
            onClick={() => onTab(item.id)}
            title={item.hint}
            aria-pressed={tab === item.id}
          >
            <item.icon size={19} strokeWidth={1.8} />
            <span>{item.label}</span>
          </button>
        ))}
      </nav>
      <div className="left-body">
        <div className="panel-heading">
          <div>
            <h2>{active.label}</h2>
            <p>{active.sub}</p>
          </div>
          {onCloseMobile && (
            <button type="button" className="icon-btn panel-close" onClick={onCloseMobile} aria-label="Close panel">
              <X size={17} />
            </button>
          )}
        </div>
        <div className="left-scroll">
          {tab === 'templates' && <TemplatesPanel {...props} />}
          {tab === 'elements' && <ElementsPanel engine={engine} brandColors={snapshot.brand.colors} />}
          {tab === 'text' && <TextPanel engine={engine} />}
          {tab === 'uploads' && <UploadsPanel {...props} />}
          {tab === 'backgrounds' && <BackgroundsPanel engine={engine} snapshot={snapshot} />}
          {tab === 'brand' && <BrandPanel engine={engine} snapshot={snapshot} onToast={props.onToast} />}
          {tab === 'assets' && <AssetPanel engine={engine} snapshot={snapshot} onToast={props.onToast} />}
          {tab === 'projects' && <ProjectsPanel {...props} />}
          {tab === 'ai' && <AiPanel {...props} />}
        </div>
      </div>
    </aside>
  );
}

function TemplatesPanel({ onUseTemplate, onUseGeneratedTemplate }: LeftPanelProps) {
  const [category, setCategory] = useState<'All' | TemplateCategory>('All');
  const templates = category === 'All' ? TEMPLATES : TEMPLATES.filter((template) => template.category === category);
  const [genCategory, setGenCategory] = useState<'All' | TemplateCategory>('All');
  const [genCount, setGenCount] = useState(6);
  const [seedText, setSeedText] = useState('20261219');
  const seed = Math.max(1, Math.floor(Number(seedText) || 1)) >>> 0;
  const generated = useMemo(() => generateTemplates({ seed, count: genCount, category: genCategory }), [seed, genCount, genCategory]);
  return (
    <div className="panel-section">
      <section className="gen-section" aria-label="Generate fresh designs">
        <h3 className="section-label">Generate fresh designs</h3>
        <p className="micro-note">Seeded originals — 12 palettes, 5 display faces and 4 layouts per format. The same seed always rebuilds the same batch; shuffle for something new. Each one opens as a fresh, fully editable project.</p>
        <div className="gen-controls">
          <label className="asset-field grow">
            <span className="field-label">Format</span>
            <select className="select-input full" value={genCategory} onChange={(event) => setGenCategory(event.target.value as 'All' | TemplateCategory)} aria-label="Generated template format">
              <option value="All">All formats</option>
              {TEMPLATE_CATEGORIES.filter((item) => item !== 'All').map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label className="asset-field">
            <span className="field-label">Batch</span>
            <select className="select-input full" value={genCount} onChange={(event) => setGenCount(Number(event.target.value))} aria-label="How many designs to generate">
              {[6, 12, 24].map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="asset-seed-row">
          <label className="asset-field grow">
            <span className="field-label">Seed</span>
            <input
              className="text-input mono"
              inputMode="numeric"
              value={seedText}
              maxLength={10}
              onChange={(event) => setSeedText(event.target.value.replace(/[^0-9]/g, ''))}
              onBlur={() => setSeedText(String(seed))}
              aria-label="Template seed"
            />
          </label>
          <button type="button" className="btn btn-secondary" onClick={() => setSeedText(String(randomSeed()))} title="Generate a new batch">
            <Shuffle size={15} /> Shuffle
          </button>
        </div>
        <div className="mini-template-grid">
          {generated.map((template) => (
            <button key={template.id} type="button" className="mini-template" onClick={() => onUseGeneratedTemplate(template)} title={`Use ${template.title} — ${template.blurb}`}>
              <span className="mini-template-art">
                <TemplateArt template={template} />
              </span>
              <span className="mini-template-meta">
                <strong>{template.title}</strong>
                <small>{template.category}</small>
              </span>
            </button>
          ))}
        </div>
      </section>
      <h3 className="section-label gen-library-label">Handcrafted library</h3>
      <select className="select-input full" value={category} onChange={(event) => setCategory(event.target.value as 'All' | TemplateCategory)} aria-label="Filter templates">
        {TEMPLATE_CATEGORIES.map((item) => (
          <option key={item} value={item}>
            {item === 'All' ? `All formats (${TEMPLATES.length})` : item}
          </option>
        ))}
      </select>
      <p className="micro-note">Using a template opens it as a fresh project. Your current work stays saved in Projects.</p>
      <div className="mini-template-grid">
        {templates.map((template) => (
          <button key={template.id} type="button" className="mini-template" onClick={() => onUseTemplate(template.id)} title={`Use ${template.title}`}>
            <span className="mini-template-art">
              <TemplateArt template={template} />
            </span>
            <span className="mini-template-meta">
              <strong>{template.title}</strong>
              <small>{template.category}</small>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

function ElementsPanel({ engine, brandColors }: { engine: EditorEngine; brandColors: string[] }) {
  const palette = brandColors.length >= 3 ? brandColors : FILL_SWATCHES.slice(0, 6);
  return (
    <div className="panel-section">
      <h3 className="section-label">Basic shapes</h3>
      <div className="shape-grid">
        {SHAPE_ITEMS.map((item) => (
          <button
            key={item.label}
            type="button"
            className="shape-tile"
            onClick={() => engine.addShape(item.kind, { color: item.color, width: item.width, height: item.height })}
          >
            <span className="shape-swatch" style={{ color: item.color }}>
              <item.icon size={26} strokeWidth={1.7} />
            </span>
            <span>{item.label}</span>
          </button>
        ))}
      </div>
      <h3 className="section-label">Photo grids</h3>
      <p className="micro-note">Drop a ready-made collage onto the artboard, then select a frame and click an upload to fill it. Any photo works — it is cropped to fit.</p>
      <div className="layout-grid">
        {COLLAGE_LAYOUTS.map((layout) => (
          <button
            key={layout.id}
            type="button"
            className="layout-tile"
            title={`Add ${layout.label} photo grid`}
            onClick={() => engine.addCollage(layout.id)}
          >
            <span className="layout-preview" aria-hidden="true">
              {layout.frames.map((frame, index) => (
                <i
                  key={index}
                  style={{ left: `${frame.x * 100}%`, top: `${frame.y * 100}%`, width: `${frame.w * 100}%`, height: `${frame.h * 100}%` }}
                />
              ))}
            </span>
            <small>{layout.label}</small>
          </button>
        ))}
      </div>
      <h3 className="section-label">Shape colour</h3>
      <p className="micro-note">Pick a paint colour, then use the toolbar tools (R for rectangle, O for ellipse, L for line) to draw on the artboard.</p>
      <div className="swatch-row">
        {palette.map((color) => (
          <button
            key={color}
            type="button"
            className="color-dot"
            style={{ background: color }}
            title={`Paint colour ${color}`}
            aria-label={`Set shape colour ${color}`}
            onClick={() => engine.setBrush({ color })}
          />
        ))}
      </div>
      <div className="callout-card">
        <strong>Draw on the canvas</strong>
        <p>Press <kbd>R</kbd>, <kbd>O</kbd> or <kbd>L</kbd> and drag. Hold <kbd>Space</kbd> to pan. Hold Shift while resizing to keep proportions.</p>
      </div>
    </div>
  );
}

function TextPanel({ engine }: { engine: EditorEngine }) {
  type TextPresetOptions = NonNullable<Parameters<EditorEngine['addText']>[1]>;
  const presets: { label: string; sample: string; meta: string; options: TextPresetOptions & { text: string } }[] = [
    { label: 'Display heading', sample: 'Big idea.', meta: 'Syne · 110 / 800', options: { text: 'Big idea.', fontFamily: 'Syne', fontSize: 110, weight: 800, fill: '#ff6a3d', width: 900, lineHeight: 0.95 } },
    { label: 'Editorial title', sample: 'A slower kind of luxury.', meta: 'Playfair · 86 / 600', options: { text: 'A slower kind\nof luxury.', fontFamily: 'Playfair Display', fontSize: 86, weight: 600, fill: '#0b0b0e', width: 860, lineHeight: 1.08 } },
    { label: 'Heavy poster', sample: 'LOUD.', meta: 'Archivo Black · 150 / 400', options: { text: 'LOUD.', fontFamily: 'Archivo Black', fontSize: 150, weight: 400, fill: '#d7ff4f', width: 900, lineHeight: 0.95 } },
    { label: 'Condensed event title', sample: 'SUMMER SESSIONS', meta: 'Bebas Neue · 130 / 400', options: { text: 'SUMMER SESSIONS', fontFamily: 'Bebas Neue', fontSize: 130, weight: 400, fill: '#f4efe5', width: 920, charSpacing: 20, lineHeight: 0.98 } },
    { label: 'Quote', sample: '“Make it mean something.”', meta: 'Cormorant · 96 / 600 italic', options: { text: '“Make it mean something.”', fontFamily: 'Cormorant Garamond', fontSize: 96, weight: 600, fill: '#f4efe5', width: 820, fontStyle: 'italic', lineHeight: 1.08 } },
    { label: 'Italic aside', sample: 'Made slowly, on purpose.', meta: 'Cormorant · 72 / 500 italic', options: { text: 'Made slowly,\non purpose.', fontFamily: 'Cormorant Garamond', fontSize: 72, weight: 500, fill: '#0b0b0e', width: 760, fontStyle: 'italic', lineHeight: 1.1 } },
    { label: 'Body paragraph', sample: 'Add a short paragraph that explains the idea in plain language.', meta: 'Manrope · 40 / 500', options: { text: 'Add a short paragraph that explains the idea in plain language.', fontFamily: 'Manrope', fontSize: 40, weight: 500, fill: '#0b0b0e', width: 760, lineHeight: 1.3, charSpacing: 0 } },
    { label: 'Centred caption', sample: 'A small line that sits under the headline.', meta: 'Manrope · 28 / 500 centred', options: { text: 'A small line that sits under the headline.', fontFamily: 'Manrope', fontSize: 28, weight: 500, fill: '#0b0b0e', width: 700, textAlign: 'center', lineHeight: 1.35, charSpacing: 0 } },
    { label: 'Tagline caps', sample: 'NEW COLLECTION — OUT NOW', meta: 'Space Grotesk · 34 / 700 tracked', options: { text: 'NEW COLLECTION — OUT NOW', fontFamily: 'Space Grotesk', fontSize: 34, weight: 700, fill: '#ff6a3d', width: 900, charSpacing: 260, lineHeight: 1.1 } },
    { label: 'Big numeral', sample: '01', meta: 'Archivo Black · 220 / 400', options: { text: '01', fontFamily: 'Archivo Black', fontSize: 220, weight: 400, fill: '#f4efe5', width: 520, lineHeight: 0.9 } },
    { label: 'Sticker label', sample: 'FRESH DROP', meta: 'Bebas Neue · 56 / 400', options: { text: 'FRESH DROP', fontFamily: 'Bebas Neue', fontSize: 56, weight: 400, fill: '#0b0b0e', width: 420, charSpacing: 80, lineHeight: 1 } },
    { label: 'Mono caption', sample: 'CAPTION / 01 — DETAILS HERE', meta: 'DM Mono · 24 / 500', options: { text: 'CAPTION / 01 — DETAILS HERE', fontFamily: 'DM Mono', fontSize: 24, weight: 500, fill: '#0b0b0e', width: 700, charSpacing: 40, lineHeight: 1.3 } },
  ];

  return (
    <div className="panel-section">
      <div className="text-preset-list">
        {presets.map((preset) => (
          <button key={preset.label} type="button" className="text-preset" onClick={() => engine.addText(preset.sample, preset.options)}>
            <span className="text-preset-sample">{preset.sample}</span>
            <span className="text-preset-meta">
              <strong>{preset.label}</strong>
              <small>{preset.meta}</small>
            </span>
            <Plus size={15} />
          </button>
        ))}
      </div>
      <div className="callout-card">
        <strong>Edit like a designer</strong>
        <p>Double-click any text layer on the canvas to edit it in place. Select it to control font, size, alignment, spacing, leading, colour and effects in the Design panel.</p>
      </div>
    </div>
  );
}

function UploadsPanel({ snapshot, engine, onUploadFiles, onToast }: LeftPanelProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files.length > 0) onUploadFiles(event.target.files);
    event.target.value = '';
  };
  const place = async (id: string) => {
    try {
      await engine.placeUpload(id);
    } catch (error) {
      onToast(error instanceof Error ? error.message : 'Could not place that image.', 'error');
    }
  };
  return (
    <div className="panel-section">
      <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" multiple hidden onChange={handleChange} />
      <button type="button" className="upload-drop" onClick={() => inputRef.current?.click()}>
        <UploadCloud size={26} strokeWidth={1.6} />
        <strong>Upload images</strong>
        <span>Click to browse or drop files on the canvas</span>
        <small>PNG · JPG · WebP · GIF · SVG — up to 12 MB each</small>
      </button>
      {snapshot.uploads.length === 0 ? (
        <div className="empty-panel">
          <ImageIcon size={22} />
          <p>No uploads yet. Your images stay inside this project in your browser.</p>
        </div>
      ) : (
        <>
          <h3 className="section-label">{snapshot.uploads.length} image{snapshot.uploads.length === 1 ? '' : 's'} in this project</h3>
          <div className="upload-grid">
            {snapshot.uploads.map((asset) => (
              <div key={asset.id} className="upload-card">
                <button type="button" className="upload-thumb" onClick={() => void place(asset.id)} title={`Place ${asset.name}`}>
                  <img src={asset.dataUrl} alt="" />
                  <span>
                    <Plus size={16} /> Place
                  </span>
                </button>
                <div className="upload-meta">
                  <strong title={asset.name}>{asset.name}</strong>
                  <small>
                    {asset.width && asset.height ? `${asset.width} × ${asset.height} · ` : ''}
                    {formatBytes(asset.size)}
                  </small>
                </div>
                <button type="button" className="upload-remove" onClick={() => engine.removeUpload(asset.id)} title="Remove from project uploads" aria-label={`Remove ${asset.name}`}>
                  <X size={13} />
                </button>
              </div>
            ))}
          </div>
        </>
      )}
      <div className="callout-card">
        <strong>About SVG uploads</strong>
        <p>In this release, uploaded SVGs are placed as high-resolution images. Shapes and text you create inside PIXELFORGE stay editable vectors.</p>
      </div>
      <StockPanel engine={engine} onToast={onToast} />
    </div>
  );
}

function BackgroundsPanel({ engine, snapshot }: { engine: EditorEngine; snapshot: EditorSnapshot }) {
  const isHex = /^#[0-9a-fA-F]{6}$/.test(snapshot.background);
  const [custom, setCustom] = useState(isHex ? snapshot.background : '#f4efe5');
  return (
    <div className="panel-section">
      {BACKGROUND_GROUPS.map((group) => {
        const items = BACKGROUNDS.filter((bg) => (bg.group ?? 'solid') === group.id);
        return (
          <section key={group.id} className="bg-group" aria-label={group.label}>
            <h3 className="section-label">{group.label}</h3>
            <p className="micro-note">{group.hint}</p>
            <div className="bg-grid">
              {items.map((bg) => (
                <button
                  key={bg.id}
                  type="button"
                  className={`bg-tile${snapshot.background === bg.fill ? ' active' : ''}`}
                  onClick={() => engine.setBackgroundFill(bg.fill)}
                  title={bg.label}
                >
                  <span style={{ background: bg.preview ?? bg.fill }} />
                  <small>{bg.label}</small>
                  {snapshot.background === bg.fill && (
                    <i>
                      <Check size={12} />
                    </i>
                  )}
                </button>
              ))}
            </div>
          </section>
        );
      })}
      <h3 className="section-label">Custom solid</h3>
      <div className="custom-bg-row">
        <input type="color" value={custom} onChange={(event) => setCustom(event.target.value)} aria-label="Custom background colour" />
        <input
          type="text"
          className="text-input"
          value={custom}
          maxLength={7}
          onChange={(event) => {
            const value = event.target.value;
            setCustom(value);
          }}
          aria-label="Custom background hex"
        />
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => engine.setBackgroundFill(/^#[0-9a-fA-F]{6}$/.test(custom) ? custom : '#f4efe5')}
        >
          Apply
        </button>
      </div>
      <div className="callout-card">
        <strong>Resize for a new format</strong>
        <p>Press <kbd>Esc</kbd> to deselect every layer, then set the artboard width and height in the Design panel. Presets include Instagram, YouTube, A4, presentations and more.</p>
      </div>
    </div>
  );
}

function BrandPanel({ engine, snapshot, onToast }: { engine: EditorEngine; snapshot: EditorSnapshot; onToast: LeftPanelProps['onToast'] }) {
  const brand = snapshot.brand;
  const update = (patch: Partial<typeof brand>) => engine.setBrand({ ...brand, ...patch });
  const addColor = () => {
    if (brand.colors.length >= 12) {
      onToast('A brand kit can hold up to 12 colours.', 'error');
      return;
    }
    const next = SWATCHES.find((swatch) => !brand.colors.includes(swatch.value))?.value ?? '#f4efe5';
    update({ colors: [...brand.colors, next] });
  };
  const paintSelected = (color: string) => {
    if (snapshot.active) {
      engine.setAppearance({ fill: color });
      onToast('Applied to the selected layer.');
    } else if (snapshot.selectedCount > 1) {
      onToast('Select a single layer to paint it.', 'error');
    } else {
      navigator.clipboard?.writeText(color).catch(() => undefined);
      onToast(`${color} copied — select a layer to paint it.`);
    }
  };
  return (
    <div className="panel-section">
      <label className="field-label" htmlFor="brand-name">Brand or studio name</label>
      <input id="brand-name" className="text-input" value={brand.name} maxLength={80} onChange={(event) => update({ name: event.target.value })} />
      <h3 className="section-label">Palette</h3>
      <p className="micro-note">Click a swatch to fill the selected layer. Edit a colour with its picker.</p>
      <div className="brand-colors">
        {brand.colors.map((color, index) => (
          <div key={`${color}-${index}`} className="brand-color">
            <button type="button" className="brand-color-paint" style={{ background: color }} onClick={() => paintSelected(color)} title={`Paint selected layer ${color}`} aria-label={`Paint selected layer ${color}`} />
            <input
              type="color"
              value={/^#[0-9a-fA-F]{6}$/.test(color) ? color : '#ff6a3d'}
              onChange={(event) => {
                const colors = [...brand.colors];
                colors[index] = event.target.value;
                update({ colors });
              }}
              aria-label={`Edit brand colour ${index + 1}`}
            />
            <button
              type="button"
              className="brand-color-remove"
              onClick={() => update({ colors: brand.colors.filter((_, colorIndex) => colorIndex !== index) })}
              aria-label={`Remove brand colour ${index + 1}`}
            >
              <X size={12} />
            </button>
          </div>
        ))}
        <button type="button" className="brand-color-add" onClick={addColor} aria-label="Add brand colour">
          <Plus size={18} />
        </button>
      </div>
      <h3 className="section-label">Typography pairing</h3>
      <label className="field-label" htmlFor="brand-heading">Heading font</label>
      <select id="brand-heading" className="select-input full" value={brand.headingFont} onChange={(event) => update({ headingFont: event.target.value })}>
        {FONT_OPTIONS.map((font) => (
          <option key={font.family} value={font.family}>
            {font.label} — {font.vibe}
          </option>
        ))}
      </select>
      <label className="field-label" htmlFor="brand-body">Body font</label>
      <select id="brand-body" className="select-input full" value={brand.bodyFont} onChange={(event) => update({ bodyFont: event.target.value })}>
        {FONT_OPTIONS.map((font) => (
          <option key={font.family} value={font.family}>
            {font.label} — {font.vibe}
          </option>
        ))}
      </select>
      <div className="font-pair-preview">
        <strong style={{ fontFamily: `'${brand.headingFont}', sans-serif` }}>Make it mean something.</strong>
        <span style={{ fontFamily: `'${brand.bodyFont}', sans-serif` }}>Good design starts with a clear voice and a short list of decisions.</span>
      </div>
      <div className="callout-card">
        <strong>Brand kits are saved separately</strong>
        <p>New projects inherit this kit from your browser. Each existing project keeps its own copy so you can adapt it per client.</p>
      </div>
    </div>
  );
}

function ProjectsPanel({ projects, snapshot, onOpenProject, onDeleteProject, onDuplicateProject, onNewProject }: LeftPanelProps) {
  return (
    <div className="panel-section">
      <button type="button" className="btn btn-primary full" onClick={onNewProject}>
        <Plus size={17} /> New blank design
      </button>
      {projects.length === 0 ? (
        <div className="empty-panel">
          <FolderOpen size={22} />
          <p>No saved projects yet. Your work autosaves here as soon as you make a change.</p>
        </div>
      ) : (
        <div className="project-list">
          {projects.map((project) => {
            const current = project.id === snapshot.projectId;
            return (
              <article key={project.id} className={`project-card${current ? ' current' : ''}`}>
                <div className="project-preview" style={{ background: project.accent }}>
                  <span>{project.width}</span>
                  <i>×</i>
                  <span>{project.height}</span>
                </div>
                <div className="project-info">
                  <strong title={project.name}>{project.name}</strong>
                  <small>
                    {project.width} × {project.height} · {project.pageCount} page{project.pageCount === 1 ? '' : 's'} · {formatRelativeDate(project.updatedAt)}
                  </small>
                  <div className="project-actions">
                    <button type="button" className="mini-btn" disabled={current} onClick={() => onOpenProject(project.id)}>
                      {current ? 'Open now' : 'Open'}
                    </button>
                    <button type="button" className="icon-btn tiny" onClick={() => onDuplicateProject(project.id)} title="Duplicate project" aria-label={`Duplicate ${project.name}`}>
                      <Copy size={14} />
                    </button>
                    <button type="button" className="icon-btn tiny danger" onClick={() => onDeleteProject(project.id)} title="Delete project" aria-label={`Delete ${project.name}`}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
      <div className="callout-card">
        <strong>Where are my files?</strong>
        <p>Projects are saved in this browser&apos;s IndexedDB (with a localStorage fallback). Clearing site data removes them, so export Project JSON or a flat file for anything important.</p>
      </div>
    </div>
  );
}

function AiPanel({ engine, snapshot, aiConfig, onAiConfig, onToast }: LeftPanelProps) {
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState('Editorial and bold');
  const [purpose, setPurpose] = useState('');
  const [paletteBrief, setPaletteBrief] = useState('');
  const [result, setResult] = useState<GeneratedDesign | null>(null);
  const [palette, setPalette] = useState<PaletteSuggestion | null>(null);
  const [critique, setCritique] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<'design' | 'palette' | 'critique' | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const provider = AI_PROVIDERS.find((item) => item.id === aiConfig.provider) ?? AI_PROVIDERS[0];
  const configured = Boolean(aiConfig.baseUrl.trim() && aiConfig.model.trim());

  const run = async (kind: 'design' | 'palette' | 'critique') => {
    if (!configured) {
      setError('Add an API base URL and model first.');
      return;
    }
    if (kind === 'design' && !prompt.trim()) {
      setError('Describe what you want to make first.');
      return;
    }
    setError('');
    setBusy(kind);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      if (kind === 'design') {
        const design = await generateDesign(
          aiConfig,
          { prompt: prompt.trim(), width: snapshot.width, height: snapshot.height, brand: snapshot.brand, style, purpose: purpose.trim() },
          controller.signal,
        );
        setResult(design);
        setPalette(null);
        onToast('Concept drafted. Review it below, then insert if you like it.');
      } else if (kind === 'palette') {
        const next = await suggestPalette(aiConfig, paletteBrief.trim() || prompt.trim(), controller.signal);
        setPalette(next);
        setResult(null);
      } else {
        const text = await critiqueDesign(aiConfig, snapshot, controller.signal);
        setCritique(text);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The AI request failed.');
    } finally {
      abortRef.current = null;
      setBusy(null);
    }
  };

  const cancel = () => abortRef.current?.abort();

  const insertDesign = () => {
    if (!result) return;
    const count = engine.addDesignElements(result.elements, { background: result.background });
    if (count > 0) {
      onToast(`Inserted ${count} layers from “${result.title}”. Undo is one click away.`);
      setResult(null);
    }
  };

  const applyPalette = () => {
    if (!palette) return;
    engine.setBrand({ ...snapshot.brand, colors: palette.colors });
    onToast('Palette saved to this project’s brand kit.');
  };

  const previewTemplate: TemplateDef | null = result
    ? {
        id: 'ai-preview',
        title: result.title,
        category: 'Poster',
        blurb: '',
        width: snapshot.width,
        height: snapshot.height,
        background: result.background,
        palette: [],
        elements: result.elements,
      }
    : null;

  return (
    <div className="panel-section ai-panel">
      <div className="ai-status-card">
        <span className={`ai-orb${busy ? ' busy' : ''}`}>
          <Sparkles size={16} />
        </span>
        <div>
          <strong>Optional copilot</strong>
          <small>Requests go straight from your browser to the provider you choose. Nothing is proxied by MYRIAD.</small>
        </div>
      </div>

      <label className="field-label" htmlFor="ai-provider">Provider preset</label>
      <select
        id="ai-provider"
        className="select-input full"
        value={aiConfig.provider}
        onChange={(event) => {
          const preset = AI_PROVIDERS.find((item) => item.id === event.target.value) ?? AI_PROVIDERS[0];
          onAiConfig({ provider: preset.id, baseUrl: preset.baseUrl, model: preset.modelHint, apiKey: '' });
          setError('');
        }}
      >
        {AI_PROVIDERS.map((item) => (
          <option key={item.id} value={item.id}>
            {item.label}
          </option>
        ))}
      </select>

      <div className="ai-config-grid">
        <div>
          <label className="field-label" htmlFor="ai-base">Base URL</label>
          <input
            id="ai-base"
            className="text-input"
            value={aiConfig.baseUrl}
            spellCheck={false}
            placeholder="https://api.openai.com/v1"
            onChange={(event) => onAiConfig({ ...aiConfig, baseUrl: event.target.value })}
          />
        </div>
        <div>
          <label className="field-label" htmlFor="ai-model">Model</label>
          <input
            id="ai-model"
            className="text-input"
            value={aiConfig.model}
            spellCheck={false}
            placeholder={provider.modelHint}
            onChange={(event) => onAiConfig({ ...aiConfig, model: event.target.value })}
          />
        </div>
      </div>
      <label className="field-label" htmlFor="ai-key">API key {provider.needsKey ? '(required for this provider)' : '(not needed for local endpoints)'}</label>
      <input
        id="ai-key"
        className="text-input"
        type="password"
        value={aiConfig.apiKey}
        autoComplete="off"
        spellCheck={false}
        placeholder="Kept in memory for this tab only"
        onChange={(event) => onAiConfig({ ...aiConfig, apiKey: event.target.value })}
      />
      <p className="micro-note">The key is never written to project files, storage or logs. Switching provider clears it. Your endpoint must allow browser CORS requests.</p>

      <div className="ai-block">
        <h3 className="section-label"><Wand2 size={14} /> Draft a layout</h3>
        <textarea
          className="textarea-input"
          rows={3}
          value={prompt}
          maxLength={1200}
          placeholder="e.g. A midnight launch poster for a synth listening bar — big type, one glowing circle, Friday 19 Dec."
          onChange={(event) => setPrompt(event.target.value)}
        />
        <div className="ai-two-col">
          <select className="select-input" value={style} onChange={(event) => setStyle(event.target.value)} aria-label="Visual direction">
            {['Editorial and bold', 'Swiss minimal', 'Loud brutalist', 'Soft and organic', 'Luxury serif', 'Retro print', 'Technical / grid'].map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
          <input className="text-input" value={purpose} maxLength={80} placeholder="Format (optional)" onChange={(event) => setPurpose(event.target.value)} />
        </div>
        <button type="button" className="btn btn-primary full" disabled={busy !== null || !configured} onClick={() => void run('design')}>
          {busy === 'design' ? <LoaderCircle size={16} className="spin" /> : <Wand2 size={16} />}
          {busy === 'design' ? 'Drafting…' : 'Draft layout with AI'}
        </button>
        {busy === 'design' && (
          <button type="button" className="btn btn-secondary btn-sm full" onClick={cancel}>Cancel request</button>
        )}
        {result && previewTemplate && (
          <div className="ai-result">
            <div className="ai-result-preview">
              <TemplateArt template={previewTemplate} />
            </div>
            <strong>{result.title}</strong>
            <small>{result.elements.length} proposed layers · review before inserting</small>
            <div className="ai-result-actions">
              <button type="button" className="btn btn-primary btn-sm" onClick={insertDesign}>Insert into canvas</button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setResult(null)}>Discard</button>
            </div>
          </div>
        )}
      </div>

      <div className="ai-block">
        <h3 className="section-label"><Palette size={14} /> Suggest a palette</h3>
        <div className="ai-inline">
          <input className="text-input" value={paletteBrief} maxLength={300} placeholder="Mood, audience or brand brief" onChange={(event) => setPaletteBrief(event.target.value)} />
          <button type="button" className="btn btn-secondary btn-sm" disabled={busy !== null || !configured} onClick={() => void run('palette')}>
            {busy === 'palette' ? <LoaderCircle size={15} className="spin" /> : <Sparkles size={15} />}
          </button>
        </div>
        {palette && (
          <div className="ai-palette">
            <strong>{palette.name}</strong>
            <div className="ai-palette-row">
              {palette.colors.map((color) => (
                <button key={color} type="button" style={{ background: color }} title={color} onClick={() => setPalette(null)} aria-label={`Palette colour ${color}`} />
              ))}
            </div>
            <p>{palette.rationale}</p>
            <button type="button" className="btn btn-secondary btn-sm full" onClick={applyPalette}>Save to brand kit</button>
          </div>
        )}
      </div>

      <div className="ai-block">
        <h3 className="section-label"><Layers size={14} /> Critique this canvas</h3>
        <p className="micro-note">Sends the layer list and artboard details — not the image — for practical art-direction notes.</p>
        <button type="button" className="btn btn-secondary full" disabled={busy !== null || !configured} onClick={() => void run('critique')}>
          {busy === 'critique' ? <LoaderCircle size={16} className="spin" /> : <Sparkles size={16} />}
          {busy === 'critique' ? 'Looking closely…' : 'Review my layout'}
        </button>
        {critique && <div className="ai-critique">{critique}</div>}
      </div>

      {error && (
        <div className="ai-error" role="alert">
          {error}
        </div>
      )}
      <p className="micro-note">Image background removal, object removal and upscaling are not part of this release. The editor stays fully usable without any AI provider.</p>
    </div>
  );
}

export { AI_PROVIDERS, SIZE_PRESETS };

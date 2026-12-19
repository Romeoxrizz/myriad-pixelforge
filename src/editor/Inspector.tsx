import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  Aperture,
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
  ArrowDownToLine,
  ArrowUpToLine,
  ChevronDown,
  ChevronUp,
  Copy,
  Crop,
  Eraser,
  Eye,
  EyeOff,
  FlipHorizontal2,
  FlipVertical2,
  Group,
  Image as ImageIcon,
  Layers,
  LoaderCircle,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Square,
  Trash2,
  Type,
  Ungroup,
  Wand2,
  X,
  LockOpen,
} from 'lucide-react';
import { BLEND_MODES, FONT_OPTIONS, SIZE_PRESETS } from '../lib/presets';
import type { EditorEngine } from './engine';
import { DEFAULT_IMAGE_LAB as DEFAULT_LAB, type EditorSnapshot, type ImageLab, type LayerInfo, type SelectedProps } from './types';
import { CropDialog } from './CropDialog';

export type InspectorTab = 'design' | 'layers' | 'photo';

interface InspectorProps {
  engine: EditorEngine;
  snapshot: EditorSnapshot;
  tab: InspectorTab;
  onTab: (tab: InspectorTab) => void;
  onToast?: (message: string, tone?: 'info' | 'error') => void;
}

function clampNumber(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function toHex6(value: string, fallback = '#000000'): string {
  if (/^#[0-9a-fA-F]{6}$/.test(value)) return value;
  if (/^#[0-9a-fA-F]{3}$/.test(value)) {
    return `#${value[1]}${value[1]}${value[2]}${value[2]}${value[3]}${value[3]}`;
  }
  return fallback;
}

function round(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

/* ------------------------------------------------------------------ atoms */

interface NumFieldProps {
  label: string;
  value: number;
  onCommit: (value: number) => void;
  suffix?: string;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  title?: string;
}

function NumField({ label, value, onCommit, suffix, min, max, step = 1, disabled, title }: NumFieldProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? String(round(value));
  const commit = () => {
    if (draft === null) return;
    const next = draft.trim() === '' ? Number.NaN : Number(draft);
    setDraft(null);
    if (Number.isFinite(next)) onCommit(next);
  };
  return (
    <label className={`num-field${disabled ? ' disabled' : ''}`} title={title}>
      <span>{label}</span>
      <input
        type="number"
        inputMode="decimal"
        value={shown}
        step={step}
        min={min}
        max={max}
        disabled={disabled}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') (event.target as HTMLInputElement).blur();
          if (event.key === 'Escape') {
            setDraft(null);
            (event.target as HTMLInputElement).blur();
          }
        }}
      />
      {suffix && <em>{suffix}</em>}
    </label>
  );
}

interface RangeFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  format?: (value: number) => string;
  disabled?: boolean;
}

function RangeField({ label, value, min, max, step = 1, onChange, format, disabled }: RangeFieldProps) {
  const clamped = Math.min(max, Math.max(min, Number.isFinite(value) ? value : 0));
  return (
    <label className={`range-field${disabled ? ' disabled' : ''}`}>
      <span className="range-head">
        <span>{label}</span>
        <output>{format ? format(round(value, 2)) : round(value, 2)}</output>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={clamped}
        disabled={disabled}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}

interface ColorFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  allowClear?: boolean;
  disabled?: boolean;
}

function ColorField({ label, value, onChange, allowClear, disabled }: ColorFieldProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const isColor = /^#[0-9a-fA-F]{3,6}$/.test(value);
  const commit = () => {
    if (draft === null) return;
    const next = draft.trim();
    setDraft(null);
    if (/^#[0-9a-fA-F]{6}$/.test(next) || /^#[0-9a-fA-F]{3}$/.test(next)) onChange(next);
  };
  return (
    <div className={`color-field${disabled ? ' disabled' : ''}`}>
      <span className="field-label">{label}</span>
      <div className="color-input-row">
        <input
          type="color"
          value={toHex6(value, '#ff6a3d')}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          aria-label={`${label} colour picker`}
        />
        <input
          className="text-input mono"
          value={draft ?? (isColor ? value : value ? value : 'none')}
          spellCheck={false}
          disabled={disabled}
          maxLength={24}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') (event.target as HTMLInputElement).blur();
            if (event.key === 'Escape') {
              setDraft(null);
              (event.target as HTMLInputElement).blur();
            }
          }}
          aria-label={`${label} hex value`}
        />
        {allowClear && value && !disabled && (
          <button type="button" className="icon-btn tiny" onClick={() => onChange('')} title={`Clear ${label.toLowerCase()}`} aria-label={`Clear ${label.toLowerCase()}`}>
            <X size={13} />
          </button>
        )}
      </div>
    </div>
  );
}

function Section({ title, children, action, defaultOpen = true }: { title: string; children: ReactNode; action?: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className={`insp-section${open ? ' open' : ''}`}>
      <div className="insp-section-head">
        <button type="button" className="insp-section-toggle" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
          {title}
          {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
        {action}
      </div>
      {open && <div className="insp-section-body">{children}</div>}
    </section>
  );
}

function IconToggle({ active, label, onClick, children, disabled }: { active?: boolean; label: string; onClick: () => void; children: ReactNode; disabled?: boolean }) {
  return (
    <button
      type="button"
      className={`icon-btn seg${active ? ' active' : ''}`}
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={Boolean(active)}
      disabled={disabled}
    >
      {children}
    </button>
  );
}

/* --------------------------------------------------------------- inspector */

const TABS: { id: InspectorTab; label: string; icon: typeof Layers }[] = [
  { id: 'design', label: 'Design', icon: SlidersHorizontal },
  { id: 'layers', label: 'Layers', icon: Layers },
  { id: 'photo', label: 'Photo', icon: Aperture },
];

export function Inspector({ engine, snapshot, tab, onTab, onToast }: InspectorProps) {
  const active = snapshot.active;
  const count = snapshot.selectedCount;
  const [cropOpen, setCropOpen] = useState(false);
  const openCrop = () => {
    if (active?.kind !== 'image') return;
    setCropOpen(true);
  };
  return (
    <aside className="inspector" aria-label="Inspector">
      <div className="inspector-tabs" role="tablist" aria-label="Inspector sections">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            className={tab === item.id ? 'active' : ''}
            onClick={() => onTab(item.id)}
          >
            <item.icon size={15} strokeWidth={1.8} />
            <span>{item.label}</span>
            {item.id === 'layers' && snapshot.layers.length > 0 && <em>{snapshot.layers.length}</em>}
          </button>
        ))}
      </div>
      <div className="inspector-scroll">
        {tab === 'design' && (
          <>
            {active && <ObjectPanel engine={engine} snapshot={snapshot} active={active} onOpenPhoto={() => onTab('photo')} onCrop={openCrop} />}
            {!active && count > 1 && <MultiPanel engine={engine} snapshot={snapshot} />}
            {!active && count === 0 && <ArtboardPanel engine={engine} snapshot={snapshot} />}
          </>
        )}
        {tab === 'layers' && <LayersPanel engine={engine} snapshot={snapshot} />}
        {tab === 'photo' && <PhotoPanel engine={engine} snapshot={snapshot} onCrop={openCrop} onToast={onToast} />}
      </div>
      {cropOpen && active && active.kind === 'image' && (
        <CropDialog
          engine={engine}
          activeId={active.id}
          imageName={active.name}
          onClose={() => setCropOpen(false)}
          onDone={(message) => onToast?.(message)}
        />
      )}
    </aside>
  );
}

/* ------------------------------------------------------------ artboard tab */

function ArtboardPanel({ engine, snapshot }: { engine: EditorEngine; snapshot: EditorSnapshot }) {
  const [w, setW] = useState(String(snapshot.width));
  const [h, setH] = useState(String(snapshot.height));
  const [renaming, setRenaming] = useState<string | null>(null);
  const [pageDraft, setPageDraft] = useState('');
  useEffect(() => {
    setW(String(snapshot.width));
    setH(String(snapshot.height));
  }, [snapshot.width, snapshot.height]);

  const presetId = SIZE_PRESETS.find((preset) => preset.width === snapshot.width && preset.height === snapshot.height)?.id ?? '';
  const applySize = () => {
    const nw = Math.round(clampNumber(Number(w), 16, 8000, snapshot.width));
    const nh = Math.round(clampNumber(Number(h), 16, 8000, snapshot.height));
    setW(String(nw));
    setH(String(nh));
    if (nw !== snapshot.width || nh !== snapshot.height) engine.setArtboardSize(nw, nh);
  };

  const startRename = (id: string, name: string) => {
    setRenaming(id);
    setPageDraft(name);
  };
  const commitRename = () => {
    if (renaming) engine.renamePage(renaming, pageDraft.trim() || 'Page');
    setRenaming(null);
  };

  return (
    <>
      <div className="insp-head">
        <div>
          <span className="insp-kicker">Artboard</span>
          <strong>
            {snapshot.width} × {snapshot.height} px
          </strong>
        </div>
        <span className="insp-hint">Nothing selected</span>
      </div>

      <Section title="Size & format">
        <div className="insp-field">
          <label className="field-label" htmlFor="artboard-preset">Format preset</label>
          <select
            id="artboard-preset"
            className="select-input full"
            value={presetId}
            onChange={(event) => {
              const preset = SIZE_PRESETS.find((item) => item.id === event.target.value);
              if (preset && preset.id !== 'custom') engine.setArtboardSize(preset.width, preset.height);
            }}
          >
            {!presetId && <option value="">Custom ({snapshot.width} × {snapshot.height})</option>}
            {SIZE_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.label} — {preset.width} × {preset.height}
              </option>
            ))}
          </select>
        </div>
        <div className="num-grid two">
          <label className="num-field wide">
            <span>W</span>
            <input type="number" inputMode="numeric" min={16} max={8000} value={w} onChange={(event) => setW(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && applySize()} />
            <em>px</em>
          </label>
          <label className="num-field wide">
            <span>H</span>
            <input type="number" inputMode="numeric" min={16} max={8000} value={h} onChange={(event) => setH(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && applySize()} />
            <em>px</em>
          </label>
        </div>
        <div className="btn-row">
          <button type="button" className="btn btn-primary btn-sm grow" onClick={applySize}>
            Apply size
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => engine.setArtboardSize(snapshot.height, snapshot.width)}
            title="Swap width and height"
          >
            <RotateCcw size={14} /> Swap
          </button>
        </div>
        <p className="micro-note">Resizing keeps every layer in place. Layers outside the new bounds stay on the canvas so you can move them back in.</p>
      </Section>

      <Section title="Grid & snapping">
        <div className="toggle-list">
          <label className="check-row">
            <input type="checkbox" checked={snapshot.showGrid} onChange={(event) => engine.setGridSettings({ showGrid: event.target.checked })} />
            <span>Show grid</span>
          </label>
          <label className="check-row">
            <input type="checkbox" checked={snapshot.snapToGrid} onChange={(event) => engine.setGridSettings({ snapToGrid: event.target.checked })} />
            <span>Snap to grid</span>
          </label>
          <label className="check-row">
            <input type="checkbox" checked={snapshot.showGuides} onChange={(event) => engine.setGridSettings({ showGuides: event.target.checked })} />
            <span>Smart alignment guides</span>
          </label>
        </div>
        <RangeField
          label="Grid size"
          value={snapshot.gridSize}
          min={8}
          max={200}
          step={4}
          onChange={(value) => engine.setGridSettings({ gridSize: value })}
          format={(value) => `${value} px`}
        />
      </Section>

      <Section title={`Pages (${snapshot.pages.length})`}>
        <div className="page-list">
          {snapshot.pages.map((page, index) => (
            <div key={page.id} className={`page-row${page.id === snapshot.activePageId ? ' active' : ''}`}>
              <span className="page-index">{index + 1}</span>
              {renaming === page.id ? (
                <input
                  className="text-input"
                  autoFocus
                  value={pageDraft}
                  maxLength={40}
                  onChange={(event) => setPageDraft(event.target.value)}
                  onBlur={commitRename}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') commitRename();
                    if (event.key === 'Escape') setRenaming(null);
                  }}
                />
              ) : (
                <button type="button" className="page-name" onClick={() => void engine.switchPage(page.id)} onDoubleClick={() => startRename(page.id, page.name)} title="Click to open · double-click to rename">
                  {page.name}
                </button>
              )}
              <button type="button" className="icon-btn tiny" onClick={() => startRename(page.id, page.name)} title="Rename page" aria-label={`Rename ${page.name}`}>
                <Pencil size={12} />
              </button>
              <button type="button" className="icon-btn tiny" onClick={() => void engine.duplicatePage()} title="Duplicate current page" aria-label="Duplicate page">
                <Copy size={12} />
              </button>
              <button
                type="button"
                className="icon-btn tiny danger"
                disabled={snapshot.pages.length <= 1}
                onClick={() => void engine.deletePage(page.id)}
                title={snapshot.pages.length <= 1 ? 'A project needs at least one page' : 'Delete page'}
                aria-label={`Delete ${page.name}`}
              >
                <Trash2 size={12} />
              </button>
            </div>
          ))}
        </div>
        <button type="button" className="btn btn-secondary btn-sm full" onClick={() => void engine.addPage()}>
          <Plus size={14} /> Add page
        </button>
      </Section>
    </>
  );
}

/* --------------------------------------------------------- multi selection */

function MultiPanel({ engine, snapshot }: { engine: EditorEngine; snapshot: EditorSnapshot }) {
  return (
    <>
      <div className="insp-head">
        <div>
          <span className="insp-kicker">Multi-selection</span>
          <strong>{snapshot.selectedCount} layers selected</strong>
        </div>
      </div>
      <Section title="Align to artboard">
        <div className="btn-row wrap">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => engine.alignSelection('left')}><AlignStartVertical size={14} /> Left</button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => engine.alignSelection('hcenter')}><AlignCenterVertical size={14} /> Centre</button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => engine.alignSelection('right')}><AlignEndVertical size={14} /> Right</button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => engine.alignSelection('top')}><AlignStartHorizontal size={14} /> Top</button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => engine.alignSelection('vcenter')}><AlignCenterHorizontal size={14} /> Middle</button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => engine.alignSelection('bottom')}><AlignEndHorizontal size={14} /> Bottom</button>
        </div>
      </Section>
      <Section title="Arrange">
        <div className="btn-row">
          <button type="button" className="btn btn-primary btn-sm grow" onClick={() => engine.groupSelection()}>
            <Group size={14} /> Group
          </button>
          <button type="button" className="btn btn-secondary btn-sm grow" onClick={() => engine.duplicateSelection()}>
            <Copy size={14} /> Duplicate
          </button>
        </div>
        <p className="micro-note">Group layers to move, scale and rotate them as one object. Ungroup from the Layers tab or with Ctrl/Cmd + Shift + G.</p>
      </Section>
      <Section title="Danger zone">
        <button type="button" className="btn btn-danger btn-sm full" onClick={() => engine.deleteSelection()}>
          <Trash2 size={14} /> Delete {snapshot.selectedCount} layers
        </button>
      </Section>
    </>
  );
}

/* ---------------------------------------------------------- single object */

function ObjectPanel({ engine, snapshot, active, onOpenPhoto, onCrop }: { engine: EditorEngine; snapshot: EditorSnapshot; active: SelectedProps; onOpenPhoto: () => void; onCrop: () => void }) {
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const text = active.text;
  const isImage = active.kind === 'image';
  const shadow = active.shadow ?? { enabled: false, color: '#000000', blur: 18, offsetX: 8, offsetY: 12 };
  const weightOptions = [300, 400, 500, 600, 700, 800, 900];
  const currentWeight = Number(text?.fontWeight ?? 500);

  return (
    <>
      <div className="insp-head">
        <div>
          <span className="insp-kicker">{active.kind === 'text' ? 'Text layer' : active.kind === 'image' ? 'Image layer' : active.kind === 'group' ? 'Group' : active.kind === 'drawing' ? 'Drawing' : 'Shape layer'}</span>
          <input
            className="layer-name-input"
            value={nameDraft ?? active.name}
            maxLength={80}
            onChange={(event) => setNameDraft(event.target.value)}
            onBlur={() => {
              if (nameDraft !== null) engine.renameLayer(active.id, nameDraft.trim() || active.name);
              setNameDraft(null);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') (event.target as HTMLInputElement).blur();
              if (event.key === 'Escape') {
                setNameDraft(null);
                (event.target as HTMLInputElement).blur();
              }
            }}
            aria-label="Layer name"
          />
        </div>
        <div className="insp-head-actions">
          <IconToggle label={active.visible ? 'Hide layer' : 'Show layer'} active={!active.visible} onClick={() => engine.setLayerVisible(active.id, !active.visible)}>
            {active.visible ? <Eye size={15} /> : <EyeOff size={15} />}
          </IconToggle>
          <IconToggle label={active.locked ? 'Unlock layer' : 'Lock layer'} active={active.locked} onClick={() => engine.setLayerLocked(active.id, !active.locked)}>
            {active.locked ? <Lock size={15} /> : <LockOpen size={15} />}
          </IconToggle>
        </div>
      </div>

      {active.locked && (
        <div className="insp-note">
          <Lock size={13} /> This layer is locked. Unlock it to move, resize or restyle it.
        </div>
      )}

      <Section title="Position & size">
        <div className="num-grid two">
          <NumField label="X" value={active.left} onCommit={(value) => engine.setGeometry({ left: value })} suffix="px" />
          <NumField label="Y" value={active.top} onCommit={(value) => engine.setGeometry({ top: value })} suffix="px" />
          <NumField label="W" value={active.width} min={1} onCommit={(value) => engine.setGeometry({ width: Math.max(1, value) })} suffix="px" />
          <NumField label="H" value={active.height} min={1} onCommit={(value) => engine.setGeometry({ height: Math.max(1, value) })} suffix="px" />
          <NumField label="Angle" value={active.angle} step={1} onCommit={(value) => engine.setGeometry({ angle: value })} suffix="°" />
          <div className="num-field-actions">
            <IconToggle label="Flip horizontally" onClick={() => engine.flipSelection('x')}>
              <FlipHorizontal2 size={15} />
            </IconToggle>
            <IconToggle label="Flip vertically" onClick={() => engine.flipSelection('y')}>
              <FlipVertical2 size={15} />
            </IconToggle>
          </div>
        </div>
        <p className="micro-note">Tip: hold Shift while resizing on the canvas to keep proportions.</p>
      </Section>

      {text && (
        <Section title="Typography">
          <div className="insp-field">
            <label className="field-label" htmlFor="insp-font">Font family</label>
            <select id="insp-font" className="select-input full" value={text.fontFamily} onChange={(event) => engine.setTextProps({ fontFamily: event.target.value })}>
              {!FONT_OPTIONS.some((font) => font.family === text.fontFamily) && <option value={text.fontFamily}>{text.fontFamily}</option>}
              {FONT_OPTIONS.map((font) => (
                <option key={font.family} value={font.family}>
                  {font.label} — {font.vibe}
                </option>
              ))}
            </select>
          </div>
          <div className="num-grid two">
            <NumField label="Size" value={text.fontSize} min={4} max={900} onCommit={(value) => engine.setTextProps({ fontSize: value })} suffix="px" />
            <label className="num-field">
              <span>Weight</span>
              <select
                className="mini-select"
                value={weightOptions.includes(currentWeight) ? currentWeight : 500}
                onChange={(event) => engine.setTextProps({ fontWeight: Number(event.target.value) })}
                aria-label="Font weight"
              >
                {weightOptions.map((weight) => (
                  <option key={weight} value={weight}>
                    {weight === 400 ? 'Regular' : weight === 500 ? 'Medium' : weight === 600 ? 'SemiBold' : weight === 700 ? 'Bold' : weight === 800 ? 'ExtraBold' : weight === 900 ? 'Black' : 'Light'}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="seg-row">
            {(['left', 'center', 'right', 'justify'] as const).map((align) => (
              <IconToggle key={align} label={`Align ${align}`} active={text.textAlign === align} onClick={() => engine.setTextProps({ textAlign: align })}>
                {align === 'left' ? <AlignStartHorizontal size={15} /> : align === 'center' ? <AlignCenterHorizontal size={15} /> : align === 'right' ? <AlignEndHorizontal size={15} /> : <Layers size={15} />}
              </IconToggle>
            ))}
            <span className="seg-gap" />
            <button type="button" className={`icon-btn seg${text.italic ? ' active' : ''}`} title="Italic" aria-label="Italic" aria-pressed={text.italic} onClick={() => engine.setTextProps({ italic: !text.italic })}>
              <em>I</em>
            </button>
            <button type="button" className={`icon-btn seg${text.underline ? ' active' : ''}`} title="Underline" aria-label="Underline" aria-pressed={text.underline} onClick={() => engine.setTextProps({ underline: !text.underline })}>
              <u>U</u>
            </button>
          </div>
          <RangeField label="Line height" value={text.lineHeight} min={0.6} max={2.4} step={0.02} onChange={(value) => engine.setTextProps({ lineHeight: value })} format={(value) => `${value.toFixed(2)}×`} />
          <RangeField
            label="Letter spacing"
            value={text.letterSpacing}
            min={-12}
            max={60}
            step={0.5}
            onChange={(value) => engine.setTextProps({ letterSpacing: value })}
            format={(value) => `${value} px`}
          />
          <ColorField label="Text colour" value={text.fill} onChange={(value) => engine.setTextProps({ fill: value })} />
          <p className="micro-note">Double-click the text on the canvas to edit the wording in place.</p>
        </Section>
      )}

      {!text && (
        <Section title={isImage ? 'Image' : 'Fill & stroke'}>
          {isImage ? (
            <>
              <div className="btn-row">
                <button type="button" className="btn btn-primary btn-sm grow" onClick={onCrop}>
                  <Crop size={14} /> Crop image
                </button>
              </div>
              <div className="btn-row">
                <button type="button" className="btn btn-secondary btn-sm grow" onClick={onOpenPhoto}>
                  <Aperture size={14} /> Open Photo Lab
                </button>
              </div>
              <p className="micro-note">Drag the crop frame to keep just the part you want. Photo Lab adds filters and edge trimming. Undo restores the full image.</p>
            </>
          ) : (
            <>
              {!active.fill.startsWith('linear-gradient') && (
                <ColorField label="Fill" value={active.fill} onChange={(value) => engine.setAppearance({ fill: value || 'transparent' })} />
              )}
              {active.fill.startsWith('linear-gradient') && <p className="micro-note">This layer uses a gradient fill. Draw a new shape from the Elements panel to swap it, or adjust opacity below.</p>}
              <ColorField label="Stroke" value={active.stroke} onChange={(value) => engine.setAppearance({ stroke: value })} allowClear />
              <RangeField label="Stroke width" value={active.strokeWidth} min={0} max={60} step={1} onChange={(value) => engine.setAppearance({ strokeWidth: value })} format={(value) => `${value} px`} />
              {active.type === 'rect' && (
                <RangeField label="Corner radius" value={active.rx} min={0} max={Math.round(Math.min(active.width, active.height) / 2)} step={1} onChange={(value) => engine.setAppearance({ rx: value })} format={(value) => `${value} px`} />
              )}
              <div className="num-grid two">
                <RangeField label="Skew X" value={active.skewX} min={-60} max={60} step={1} onChange={(value) => engine.setAppearance({ skewX: value })} format={(value) => `${value}°`} />
                <RangeField label="Skew Y" value={active.skewY} min={-60} max={60} step={1} onChange={(value) => engine.setAppearance({ skewY: value })} format={(value) => `${value}°`} />
              </div>
            </>
          )}
        </Section>
      )}

      <Section title="Opacity & blend">
        <RangeField label="Opacity" value={Math.round(active.opacity * 100)} min={0} max={100} step={1} onChange={(value) => engine.setAppearance({ opacity: value / 100 })} format={(value) => `${value}%`} />
        <div className="insp-field">
          <label className="field-label" htmlFor="insp-blend">Blend mode</label>
          <select id="insp-blend" className="select-input full" value={active.blendMode} onChange={(event) => engine.setAppearance({ blendMode: event.target.value })}>
            {BLEND_MODES.map((mode) => (
              <option key={mode} value={mode}>
                {mode === 'source-over' ? 'Normal' : mode.replace(/-/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase())}
              </option>
            ))}
          </select>
        </div>
      </Section>

      <Section title="Shadow & glow" defaultOpen={shadow.enabled}>
        <label className="check-row">
          <input type="checkbox" checked={shadow.enabled} onChange={(event) => engine.setShadowProps({ enabled: event.target.checked })} />
          <span>Enable drop shadow</span>
        </label>
        {shadow.enabled && (
          <>
            <ColorField label="Shadow colour" value={shadow.color} onChange={(value) => engine.setShadowProps({ color: value })} />
            <RangeField label="Softness" value={shadow.blur} min={0} max={120} step={1} onChange={(value) => engine.setShadowProps({ blur: value })} format={(value) => `${value} px`} />
            <div className="num-grid two">
              <NumField label="Offset X" value={shadow.offsetX} onCommit={(value) => engine.setShadowProps({ offsetX: value })} suffix="px" />
              <NumField label="Offset Y" value={shadow.offsetY} onCommit={(value) => engine.setShadowProps({ offsetY: value })} suffix="px" />
            </div>
            <p className="micro-note">Tip: set a bright colour and zero offsets for a soft outer glow.</p>
          </>
        )}
      </Section>

      <Section title="Align & arrange">
        <div className="seg-row">
          <IconToggle label="Align left" onClick={() => engine.alignSelection('left')}><AlignStartVertical size={15} /></IconToggle>
          <IconToggle label="Align horizontal centre" onClick={() => engine.alignSelection('hcenter')}><AlignCenterVertical size={15} /></IconToggle>
          <IconToggle label="Align right" onClick={() => engine.alignSelection('right')}><AlignEndVertical size={15} /></IconToggle>
          <IconToggle label="Align top" onClick={() => engine.alignSelection('top')}><AlignStartHorizontal size={15} /></IconToggle>
          <IconToggle label="Align vertical middle" onClick={() => engine.alignSelection('vcenter')}><AlignCenterHorizontal size={15} /></IconToggle>
          <IconToggle label="Align bottom" onClick={() => engine.alignSelection('bottom')}><AlignEndHorizontal size={15} /></IconToggle>
        </div>
        <div className="seg-row">
          <IconToggle label="Bring to front" onClick={() => engine.bringToFront(active.id)}><ArrowUpToLine size={15} /></IconToggle>
          <IconToggle label="Bring forward" onClick={() => engine.bringForward(active.id)}><ChevronUp size={15} /></IconToggle>
          <IconToggle label="Send backward" onClick={() => engine.sendBackward(active.id)}><ChevronDown size={15} /></IconToggle>
          <IconToggle label="Send to back" onClick={() => engine.sendToBack(active.id)}><ArrowDownToLine size={15} /></IconToggle>
        </div>
      </Section>

      <Section title="Layer actions">
        <div className="btn-row">
          <button type="button" className="btn btn-secondary btn-sm grow" onClick={() => engine.duplicateSelection()}>
            <Copy size={14} /> Duplicate
          </button>
          {active.kind === 'group' ? (
            <button type="button" className="btn btn-secondary btn-sm grow" onClick={() => engine.ungroupSelection()}>
              <Ungroup size={14} /> Ungroup
            </button>
          ) : (
            <button type="button" className="btn btn-secondary btn-sm grow" onClick={() => engine.groupSelection()} disabled={snapshot.layers.length < 2 && snapshot.selectedCount < 2} title="Select two or more layers to group them">
              <Group size={14} /> Group
            </button>
          )}
        </div>
        <button type="button" className="btn btn-danger btn-sm full" onClick={() => engine.deleteSelection()}>
          <Trash2 size={14} /> Delete layer
        </button>
      </Section>
    </>
  );
}

/* ------------------------------------------------------------- layers tab */

function layerIcon(layer: LayerInfo) {
  if (layer.isGroup) return <Group size={14} />;
  if (layer.type === 'text') return <Type size={14} />;
  if (layer.type === 'image') return <ImageIcon size={14} />;
  if (layer.type === 'drawing') return <Pencil size={14} />;
  return <Square size={14} />;
}

function LayersPanel({ engine, snapshot }: { engine: EditorEngine; snapshot: EditorSnapshot }) {
  const [renaming, setRenaming] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const primary = snapshot.active ?? (snapshot.selectedIds.length > 0 ? { id: snapshot.selectedIds[snapshot.selectedIds.length - 1] } : null);

  const commitRename = () => {
    if (renaming) engine.renameLayer(renaming, draft.trim() || 'Layer');
    setRenaming(null);
  };

  return (
    <>
      <div className="insp-head">
        <div>
          <span className="insp-kicker">Layers</span>
          <strong>{snapshot.layers.length} layer{snapshot.layers.length === 1 ? '' : 's'}</strong>
        </div>
      </div>
      <div className="layer-toolbar">
        <IconToggle label="Bring to front" disabled={!primary} onClick={() => primary && engine.bringToFront(primary.id)}><ArrowUpToLine size={15} /></IconToggle>
        <IconToggle label="Bring forward" disabled={!primary} onClick={() => primary && engine.bringForward(primary.id)}><ChevronUp size={15} /></IconToggle>
        <IconToggle label="Send backward" disabled={!primary} onClick={() => primary && engine.sendBackward(primary.id)}><ChevronDown size={15} /></IconToggle>
        <IconToggle label="Send to back" disabled={!primary} onClick={() => primary && engine.sendToBack(primary.id)}><ArrowDownToLine size={15} /></IconToggle>
        <span className="seg-gap" />
        <IconToggle label="Group selection (Ctrl/Cmd + G)" disabled={snapshot.selectedCount < 2} onClick={() => engine.groupSelection()}><Group size={15} /></IconToggle>
        <IconToggle label="Ungroup (Ctrl/Cmd + Shift + G)" disabled={snapshot.active?.kind !== 'group'} onClick={() => engine.ungroupSelection()}><Ungroup size={15} /></IconToggle>
        <IconToggle label="Duplicate (Ctrl/Cmd + D)" disabled={snapshot.selectedCount === 0} onClick={() => void engine.duplicateSelection()}><Copy size={15} /></IconToggle>
        <IconToggle label="Delete (Del)" disabled={snapshot.selectedCount === 0} onClick={() => engine.deleteSelection()}><Trash2 size={15} /></IconToggle>
      </div>
      {snapshot.layers.length === 0 ? (
        <div className="empty-panel">
          <Layers size={22} />
          <p>No layers on this page yet. Add a shape, text or image from the left panel — or drop an image straight onto the canvas.</p>
        </div>
      ) : (
        <div className="layer-list" role="listbox" aria-label="Layers" aria-multiselectable="true">
          {snapshot.layers.map((layer) => (
            <div
              key={layer.id}
              role="option"
              aria-selected={layer.selected}
              tabIndex={0}
              className={`layer-row${layer.selected ? ' selected' : ''}${layer.visible ? '' : ' is-hidden'}${layer.locked ? ' is-locked' : ''}`}
              onClick={() => engine.selectById(layer.id)}
              onDoubleClick={() => {
                setRenaming(layer.id);
                setDraft(layer.name);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') engine.selectById(layer.id);
              }}
            >
              <span className="layer-type">{layerIcon(layer)}</span>
              {renaming === layer.id ? (
                <input
                  className="text-input layer-rename"
                  autoFocus
                  value={draft}
                  maxLength={80}
                  onClick={(event) => event.stopPropagation()}
                  onChange={(event) => setDraft(event.target.value)}
                  onBlur={commitRename}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') commitRename();
                    if (event.key === 'Escape') setRenaming(null);
                  }}
                  aria-label="Rename layer"
                />
              ) : (
                <span className="layer-title" title={`${layer.name} — double-click to rename`}>
                  {layer.name}
                </span>
              )}
              <button
                type="button"
                className="icon-btn tiny"
                onClick={(event) => {
                  event.stopPropagation();
                  engine.setLayerVisible(layer.id, !layer.visible);
                }}
                title={layer.visible ? 'Hide layer' : 'Show layer'}
                aria-label={`${layer.visible ? 'Hide' : 'Show'} ${layer.name}`}
              >
                {layer.visible ? <Eye size={14} /> : <EyeOff size={14} />}
              </button>
              <button
                type="button"
                className="icon-btn tiny"
                onClick={(event) => {
                  event.stopPropagation();
                  engine.setLayerLocked(layer.id, !layer.locked);
                }}
                title={layer.locked ? 'Unlock layer' : 'Lock layer'}
                aria-label={`${layer.locked ? 'Unlock' : 'Lock'} ${layer.name}`}
              >
                {layer.locked ? <Lock size={14} /> : <LockOpen size={14} />}
              </button>
            </div>
          ))}
        </div>
      )}
      <p className="micro-note layers-foot">Click to select. The top row sits in front. Shift-click or drag a marquee on the canvas to select several layers.</p>
    </>
  );
}

/* --------------------------------------------------------------- photo tab */

const LAB_CONTROLS: { key: keyof ImageLab; label: string; min: number; max: number; step: number; suffix: string; format?: (value: number) => string }[] = [
  { key: 'exposure', label: 'Exposure', min: -100, max: 100, step: 1, suffix: '' },
  { key: 'brightness', label: 'Brightness', min: -100, max: 100, step: 1, suffix: '' },
  { key: 'contrast', label: 'Contrast', min: -100, max: 100, step: 1, suffix: '' },
  { key: 'gamma', label: 'Midtones', min: 0.2, max: 2.2, step: 0.01, suffix: '', format: (value) => value.toFixed(2) },
  { key: 'saturation', label: 'Saturation', min: -100, max: 100, step: 1, suffix: '' },
  { key: 'temperature', label: 'Temperature', min: -100, max: 100, step: 1, suffix: '', format: (value) => (value > 0 ? `+${value} warm` : value < 0 ? `${value} cool` : '0') },
  { key: 'hue', label: 'Hue rotation', min: -180, max: 180, step: 1, suffix: '°' },
  { key: 'sharpen', label: 'Sharpen', min: 0, max: 100, step: 1, suffix: '' },
  { key: 'blur', label: 'Soften', min: 0, max: 100, step: 1, suffix: '' },
  { key: 'noise', label: 'Film grain', min: 0, max: 40, step: 1, suffix: '' },
  { key: 'pixelate', label: 'Pixelate', min: 0, max: 40, step: 1, suffix: ' px' },
];

/** Original one-tap looks, each a combination of the Photo Lab controls. */
const PHOTO_PRESETS: { id: string; label: string; swatch: string; lab: Partial<ImageLab> }[] = [
  { id: 'original', label: 'Original', swatch: 'linear-gradient(135deg, #ff8a5b, #9b3d7a 60%, #2c1b5e)', lab: {} },
  { id: 'vivid', label: 'Vivid', swatch: 'linear-gradient(135deg, #ff6a3d, #d7ff4f)', lab: { exposure: 6, contrast: 22, saturation: 38 } },
  { id: 'noir', label: 'Noir', swatch: 'linear-gradient(135deg, #f4efe5, #0b0b0e)', lab: { contrast: 30, saturation: -100, brightness: -4 } },
  { id: 'faded', label: 'Faded film', swatch: 'linear-gradient(135deg, #c9b8a6, #6d7a8a)', lab: { contrast: -18, saturation: -24, brightness: 8, noise: 14 } },
  { id: 'dusk', label: 'Dusk', swatch: 'linear-gradient(135deg, #2c1b5e, #ff6a3d)', lab: { exposure: -6, contrast: 10, saturation: 12, hue: -14 } },
  { id: 'mint', label: 'Cool mint', swatch: 'linear-gradient(135deg, #8ff0d0, #4d7cff)', lab: { hue: 28, saturation: 14, brightness: 4 } },
  { id: 'warm', label: 'Golden hour', swatch: 'linear-gradient(135deg, #ffd27a, #ff6a3d)', lab: { hue: -18, saturation: 18, exposure: 5, contrast: 8, temperature: 32 } },
  { id: 'arctic', label: 'Arctic', swatch: 'linear-gradient(135deg, #d7efff, #4d7cff)', lab: { temperature: -38, saturation: -8, contrast: 12, gamma: 1.08, sharpen: 24 } },
  { id: 'dream', label: 'Soft dream', swatch: 'linear-gradient(135deg, #f6c9c0, #c7b8ff)', lab: { blur: 14, brightness: 10, saturation: -10, exposure: 4 } },
  { id: 'arcade', label: 'Arcade', swatch: 'linear-gradient(135deg, #d7ff4f, #4d7cff)', lab: { pixelate: 9, saturation: 30, contrast: 14 } },
];

function PhotoPanel({ engine, snapshot, onCrop, onToast }: { engine: EditorEngine; snapshot: EditorSnapshot; onCrop: () => void; onToast?: (message: string, tone?: 'info' | 'error') => void }) {
  const active = snapshot.active;
  const isImage = active?.kind === 'image' && Boolean(active.lab);
  const [trim, setTrim] = useState({ left: 0, right: 0, top: 0, bottom: 0 });
  const [busy, setBusy] = useState<'enhance' | 'background' | null>(null);
  const [bgTolerance, setBgTolerance] = useState(28);
  const activeId = active?.id ?? '';
  useEffect(() => {
    setTrim({ left: 0, right: 0, top: 0, bottom: 0 });
    setBusy(null);
  }, [activeId]);

  const labKey = active?.lab ? JSON.stringify(active.lab) : '';
  const preview = useMemo(() => {
    if (!isImage) return '';
    try {
      return engine.previewImage(420);
    } catch {
      return '';
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, activeId, labKey, isImage, snapshot.width, snapshot.height]);

  const trimDirty = trim.left + trim.right + trim.top + trim.bottom > 0;
  const trimValid = trim.left + trim.right < 96 && trim.top + trim.bottom < 96;

  return (
    <>
      <div className="insp-head">
        <div>
          <span className="insp-kicker">Photo Lab</span>
          <strong>Non-destructive filters</strong>
        </div>
      </div>
      {!isImage || !active?.lab ? (
        <div className="empty-panel">
          <Aperture size={24} />
          <p>Select an image layer on the canvas to grade it. Filters apply live and export with your design, while the uploaded original stays untouched in your project.</p>
          <p className="micro-note">Need an image? Open the Uploads tab on the left and add a PNG, JPEG, WebP, GIF or SVG.</p>
        </div>
      ) : (
        <>
          <div className="photo-preview" style={{ background: snapshot.background.startsWith('linear-gradient') ? snapshot.background : snapshot.background }}>
            {preview && <img src={preview} alt="Live preview of the filtered artboard" />}
          </div>
          <div className="photo-preview-meta">
            <span>{active.name}</span>
            <button type="button" className="mini-btn" onClick={() => engine.resetImageLab()} title="Reset all adjustments">
              <RotateCcw size={12} /> Reset all
            </button>
          </div>
          <Section title="Smart tools" defaultOpen>
            <p className="micro-note">Runs in your browser on the selected image&apos;s pixels. Both tools are undoable, so the original comes back with one press.</p>
            <div className="btn-row">
              <button
                type="button"
                className="btn btn-primary btn-sm grow"
                disabled={busy !== null}
                onClick={() => {
                  if (busy) return;
                  setBusy('enhance');
                  void engine
                    .autoEnhance()
                    .catch((error) => onToast?.(error instanceof Error ? error.message : 'Auto enhance failed.', 'error'))
                    .finally(() => setBusy(null));
                }}
              >
                {busy === 'enhance' ? <LoaderCircle size={14} className="spin" /> : <Wand2 size={14} />} Auto enhance
              </button>
            </div>
            <RangeField
              label="Background tolerance"
              value={bgTolerance}
              min={0}
              max={100}
              step={1}
              onChange={setBgTolerance}
              format={(value) => `${value}%`}
            />
            <div className="btn-row">
              <button
                type="button"
                className="btn btn-secondary btn-sm grow"
                disabled={busy !== null}
                onClick={() => {
                  if (busy) return;
                  setBusy('background');
                  void engine
                    .removeBackground({ tolerance: bgTolerance, feather: 1 })
                    .catch((error) => onToast?.(error instanceof Error ? error.message : 'Background removal failed.', 'error'))
                    .finally(() => setBusy(null));
                }}
              >
                {busy === 'background' ? <LoaderCircle size={14} className="spin" /> : <Eraser size={14} />} Remove background
              </button>
            </div>
            <p className="micro-note">
              Background removal works offline from your photo&apos;s border colour. It is built for plain or gently varying backdrops; busy scenes
              keep more background. Raise the tolerance to cut more, lower it to keep more.
            </p>
          </Section>
          <Section title="One-tap looks" defaultOpen={false}>
            <p className="micro-note">Each look sets the sliders below to a ready-made combination. Tweak anything afterwards.</p>
            <div className="look-grid" role="group" aria-label="Photo looks">
              {PHOTO_PRESETS.map((preset) => {
                const applied = JSON.stringify({ ...DEFAULT_LAB, ...preset.lab }) === labKey;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className={`look-tile${applied ? ' active' : ''}`}
                    aria-pressed={applied}
                    title={`Apply ${preset.label}`}
                    onClick={() => {
                      engine.resetImageLab();
                      const keys = Object.keys(preset.lab) as (keyof ImageLab)[];
                      if (keys.length > 0) engine.setImageLab({ ...preset.lab });
                    }}
                  >
                    <span style={{ background: preset.swatch }} />
                    <small>{preset.label}</small>
                  </button>
                );
              })}
            </div>
          </Section>
          <Section title="Crop" defaultOpen>
            <p className="micro-note">Drag a frame over the image to keep only the part you need. Works on the current pixels and is always undoable.</p>
            <button type="button" className="btn btn-primary btn-sm full" onClick={onCrop}>
              <Crop size={14} /> Open crop dialog
            </button>
          </Section>
          <div className="insp-section-body lab-controls">
            {LAB_CONTROLS.map((control) => (
              <RangeField
                key={control.key}
                label={control.label}
                value={active.lab![control.key]}
                min={control.min}
                max={control.max}
                step={control.step}
                onChange={(value) => engine.setImageLab({ [control.key]: value } as Partial<ImageLab>)}
                format={control.format ?? ((value) => `${value}${control.suffix}`)}
              />
            ))}
          </div>

          <Section title="Edge trim" defaultOpen={false}>
            <p className="micro-note">Trim slices a fixed percentage off each edge. For arbitrary framing use the crop dialog above. Each step is undoable.</p>
            <div className="trim-grid">
              <RangeField label="Left" value={trim.left} min={0} max={45} step={1} onChange={(value) => setTrim((prev) => ({ ...prev, left: value }))} format={(value) => `${value}%`} />
              <RangeField label="Right" value={trim.right} min={0} max={45} step={1} onChange={(value) => setTrim((prev) => ({ ...prev, right: value }))} format={(value) => `${value}%`} />
              <RangeField label="Top" value={trim.top} min={0} max={45} step={1} onChange={(value) => setTrim((prev) => ({ ...prev, top: value }))} format={(value) => `${value}%`} />
              <RangeField label="Bottom" value={trim.bottom} min={0} max={45} step={1} onChange={(value) => setTrim((prev) => ({ ...prev, bottom: value }))} format={(value) => `${value}%`} />
            </div>
            {!trimValid && <div className="insp-note error">Those slices would remove the whole image. Reduce the trim amounts.</div>}
            <div className="btn-row">
              <button
                type="button"
                className="btn btn-primary btn-sm grow"
                disabled={!trimDirty || !trimValid}
                onClick={() => {
                  void engine.trimImage(trim).then(() => setTrim({ left: 0, right: 0, top: 0, bottom: 0 }));
                }}
              >
                Apply trim
              </button>
              <button type="button" className="btn btn-secondary btn-sm" disabled={!trimDirty} onClick={() => setTrim({ left: 0, right: 0, top: 0, bottom: 0 })}>
                Clear
              </button>
            </div>
            <p className="micro-note">Undo restores the untrimmed image at any time.</p>
          </Section>
        </>
      )}
    </>
  );
}

export default Inspector;

import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type MouseEvent as ReactMouseEvent } from 'react';
import {
  Circle,
  Copy,
  Download,
  FileJson,
  FileUp,
  Grid3x3,
  Hand,
  Image as ImageIcon,
  Keyboard,
  Magnet,
  Maximize,
  Minus,
  MousePointer2,
  PanelLeft,
  PanelRight,
  Pencil,
  Plus,
  Redo2,
  Square,
  Trash2,
  Undo2,
  ZoomIn,
  ZoomOut,
  X,
  Layers,
  ChevronDown,
  Check,
  LoaderCircle,
  Search,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { createBlankProject, createProjectFromTemplate, createProjectFromTemplateId, formatBytes } from '../lib/project';
import { getTemplate, type TemplateDef } from '../lib/templates';
import { deleteProject, getProject, listProjects } from '../lib/storage';
import { SIZE_PRESETS } from '../lib/presets';
import type { Command } from '../lib/commands';
import { CommandPalette } from './CommandPalette';
import { EditorEngine } from './engine';
import { Inspector, type InspectorTab } from './Inspector';
import { LeftPanel, type LeftTab } from './LeftPanel';
import type { AiConfig } from './ai';
import type { EditorSnapshot, ProjectSummary, Tool } from './types';

interface EditorProps {
  templateId: string | null;
}

interface ToastState {
  id: number;
  message: string;
  tone: 'info' | 'error';
}

interface ContextMenuState {
  x: number;
  y: number;
  hasSelection: boolean;
}

const TOOLS: { id: Tool; label: string; key: string; icon: typeof MousePointer2 }[] = [
  { id: 'select', label: 'Select', key: 'V', icon: MousePointer2 },
  { id: 'hand', label: 'Hand / pan', key: 'H', icon: Hand },
  { id: 'rect', label: 'Rectangle', key: 'R', icon: Square },
  { id: 'ellipse', label: 'Ellipse', key: 'O', icon: Circle },
  { id: 'line', label: 'Line', key: 'L', icon: Minus },
  { id: 'brush', label: 'Brush', key: 'B', icon: Pencil },
];

const SHORTCUTS: { group: string; items: [string, string][] }[] = [
  { group: 'Tools', items: [['V', 'Select & move'], ['H', 'Hand / pan'], ['R', 'Rectangle'], ['O', 'Ellipse'], ['L', 'Line'], ['B', 'Brush'], ['Space (hold)', 'Temporary hand'], ['Esc', 'Deselect / back to select']] },
  { group: 'Edit', items: [['Ctrl/Cmd + Z', 'Undo'], ['Ctrl/Cmd + Shift + Z / Ctrl + Y', 'Redo'], ['Ctrl/Cmd + C', 'Copy'], ['Ctrl/Cmd + X', 'Cut'], ['Ctrl/Cmd + V', 'Paste'], ['Ctrl/Cmd + D', 'Duplicate'], ['Delete / Backspace', 'Delete selection'], ['Ctrl/Cmd + A', 'Select all'], ['Ctrl/Cmd + G', 'Group'], ['Ctrl/Cmd + Shift + G', 'Ungroup']] },
  { group: 'Arrange', items: [['Arrows', 'Nudge 1 px'], ['Shift + Arrows', 'Nudge 10 px'], ['Ctrl/Cmd + ]', 'Bring forward'], ['Ctrl/Cmd + [', 'Send backward'], ['Ctrl/Cmd + Shift + ]', 'Bring to front'], ['Ctrl/Cmd + Shift + [', 'Send to back'], ['Double-click', 'Edit text in place']] },
  { group: 'View', items: [['Ctrl/Cmd + K', 'Command palette'], ['+ / -', 'Zoom in / out'], ['0', 'Fit artboard'], ['1', 'Zoom to 100%'], ['Shift + 0', 'Centre artboard'], ['Right-click', 'Context menu']] },
];

function isTypingTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || !el.tagName) return false;
  const tag = el.tagName.toLowerCase();
  return tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable;
}

export function Editor({ templateId }: EditorProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const engineRef = useRef<EditorEngine | null>(null);
  const toastTimer = useRef<number | null>(null);
  const spaceHeld = useRef(false);

  const [snapshot, setSnapshot] = useState<EditorSnapshot | null>(null);
  const [engine, setEngine] = useState<EditorEngine | null>(null);
  const [ready, setReady] = useState(false);
  const [bootError, setBootError] = useState('');
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [leftTab, setLeftTab] = useState<LeftTab>('templates');
  const [inspTab, setInspTab] = useState<InspectorTab>('design');
  const [leftOpen, setLeftOpen] = useState(true);
  const [inspOpen, setInspOpen] = useState(true);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [dragging, setDragging] = useState(false);
  const [aiConfig, setAiConfig] = useState<AiConfig>({ provider: 'openai', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4.1-mini', apiKey: '' });
  const [pendingTemplate, setPendingTemplate] = useState<TemplateDef | null>(() => getTemplate(templateId) ?? null);
  const [canvasElSize, setCanvasElSize] = useState({ w: 0, h: 0 });
  const [rulerTick, setRulerTick] = useState(0);

  const showToast = useCallback((message: string, tone: 'info' | 'error' = 'info') => {
    setToast({ id: Date.now(), message, tone });
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), tone === 'error' ? 5200 : 3400);
  }, []);

  const refreshProjects = useCallback(() => {
    void listProjects().then(setProjects).catch(() => undefined);
  }, []);

  /* ---------------------------------------------------------- engine boot */
  useEffect(() => {
    let disposed = false;
    const instance = new EditorEngine({
      onSnapshot: (next) => {
        if (!disposed) setSnapshot(next);
      },
      onProjectsChanged: refreshProjects,
      onToast: showToast,
    });
    engineRef.current = instance;
    setEngine(instance);
    refreshProjects();

    const boot = async () => {
      if (!canvasRef.current || !hostRef.current) return;
      await instance.mount(canvasRef.current, hostRef.current);
      if (disposed) return;
      const tpl = getTemplate(templateId);
      if (tpl) {
        const project = createProjectFromTemplateId(tpl.id);
        if (project) {
          await instance.initProject(project);
          await instance.applyTemplate(tpl);
        }
      } else {
        const recent = await listProjects().catch(() => []);
        const last = recent[0] ? await getProject(recent[0].id).catch(() => null) : null;
        const project = last ?? createBlankProject({ width: 1080, height: 1080, background: '#f4efe5' });
        await instance.initProject(project);
        if (!last) await instance.saveNow(true);
      }
      if (!disposed) {
        setReady(true);
        setSnapshot(instance.getSnapshot());
        setCanvasElSize({ w: hostRef.current?.clientWidth ?? 0, h: hostRef.current?.clientHeight ?? 0 });
        refreshProjects();
      }
    };
    boot().catch((error) => {
      console.error(error);
      if (!disposed) setBootError(error instanceof Error ? error.message : 'The editor could not start.');
    });
    return () => {
      disposed = true;
      instance.destroy();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* -------------------------------------------------------- viewport size */
  useEffect(() => {
    const host = hostRef.current;
    if (!host || !ready) return;
    const observer = new ResizeObserver(() => {
      setCanvasElSize({ w: host.clientWidth, h: host.clientHeight });
      setRulerTick((value) => value + 1);
    });
    observer.observe(host);
    return () => observer.disconnect();
  }, [ready]);

  /* -------------------------------------------------------- projects list */
  const openProject = useCallback(async (id: string) => {
    const inst = engineRef.current;
    if (!inst) return;
    if (id === inst.getProject()?.id) return;
    const project = await getProject(id);
    if (!project) {
      showToast('That project could not be found in local storage.', 'error');
      refreshProjects();
      return;
    }
    await inst.initProject(project);
    setPendingTemplate(null);
    showToast(`Opened “${project.name}”.`);
  }, [refreshProjects, showToast]);

  const openTemplate = useCallback(async (tpl: TemplateDef, project: ReturnType<typeof createProjectFromTemplate>) => {
    const inst = engineRef.current;
    if (!inst) return;
    await inst.initProject(project);
    await inst.applyTemplate(tpl);
    await inst.saveNow(true);
    setPendingTemplate(null);
    refreshProjects();
    showToast(`“${tpl.title}” is open as a fresh project.`);
  }, [refreshProjects, showToast]);

  const useTemplate = useCallback(async (id: string) => {
    const tpl = getTemplate(id);
    const project = tpl ? createProjectFromTemplateId(tpl.id) : null;
    if (!tpl || !project) return;
    await openTemplate(tpl, project);
  }, [openTemplate]);

  const useGeneratedTemplate = useCallback(async (tpl: TemplateDef) => {
    await openTemplate(tpl, createProjectFromTemplate(tpl));
  }, [openTemplate]);

  const newBlank = useCallback(async (width: number, height: number, name: string) => {
    const inst = engineRef.current;
    if (!inst) return;
    const project = createBlankProject({ width, height, name: name.trim() || 'Untitled design', background: '#f4efe5' });
    await inst.initProject(project);
    await inst.saveNow(true);
    setNewOpen(false);
    setPendingTemplate(null);
    refreshProjects();
    showToast(`New ${width} × ${height} design created.`);
  }, [refreshProjects, showToast]);

  const removeProject = useCallback(async (id: string) => {
    const inst = engineRef.current;
    const current = inst?.getProject()?.id === id;
    if (current) {
      showToast('Open a different project first — the project you are editing cannot be deleted.', 'error');
      return;
    }
    await deleteProject(id);
    refreshProjects();
    showToast('Project deleted from this browser.');
  }, [refreshProjects, showToast]);

  const duplicateProject = useCallback(async (id: string) => {
    const source = await getProject(id);
    if (!source) {
      showToast('That project could not be found in local storage.', 'error');
      return;
    }
    if (source.id === engineRef.current?.getProject()?.id) engineRef.current?.flushPending();
    const copy = { ...source, id: `prj_${Math.random().toString(36).slice(2, 10)}`, name: `${source.name} copy`, createdAt: Date.now(), updatedAt: Date.now() };
    const { putProject } = await import('../lib/storage');
    await putProject(copy);
    refreshProjects();
    showToast(`Duplicated as “${copy.name}”.`);
  }, [refreshProjects, showToast]);

  const uploadFiles = useCallback(async (files: FileList | File[], placeFirst = false) => {
    const inst = engineRef.current;
    if (!inst) return;
    const list = Array.from(files).filter((file) => /^image\//.test(file.type));
    if (list.length === 0) {
      showToast('Drop PNG, JPEG, WebP, GIF or SVG image files.', 'error');
      return;
    }
    let placed = 0;
    for (const file of list) {
      try {
        const asset = await inst.registerUpload(file);
        if (placeFirst || list.length === 1) {
          await inst.placeUpload(asset.id);
          placed += 1;
        }
      } catch (error) {
        showToast(error instanceof Error ? error.message : `Could not add ${file.name}.`, 'error');
      }
    }
    setLeftTab('uploads');
    if (placed > 0) showToast(list.length === 1 ? `Placed “${list[0].name}”.` : `Placed ${placed} images.`);
    else if (list.length > 0) showToast(`${list.length} image${list.length === 1 ? '' : 's'} added to Uploads — click to place.`);
  }, [showToast]);

  /* ------------------------------------------------------------ shortcuts */
  useEffect(() => {
    if (!engine) return;
    const isEditingCanvasText = () => {
      const active = engine.getCanvas()?.getActiveObject() as { isEditing?: boolean } | undefined;
      return Boolean(active?.isEditing);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      const typing = isTypingTarget(event.target) || isEditingCanvasText();
      const mod = event.metaKey || event.ctrlKey;
      const key = event.key;
      if (mod && key.toLowerCase() === 'k') {
        event.preventDefault();
        setContextMenu(null);
        setPaletteOpen((value) => !value);
        return;
      }
      if (key === 'Escape') {
        setContextMenu(null);
        setExportOpen(false);
        setShortcutsOpen(false);
        setNewOpen(false);
        setPaletteOpen(false);
        if (typing) return;
        engine.clearSelection();
        if (engine.getSnapshot().tool !== 'select') engine.setTool('select');
        return;
      }
      if (typing) return;
      if (event.code === 'Space') {
        event.preventDefault();
        if (!spaceHeld.current) {
          spaceHeld.current = true;
          engine.setSpaceHeld(true);
        }
        return;
      }
      if (mod) {
        const lower = key.toLowerCase();
        if (lower === 'z') {
          event.preventDefault();
          if (event.shiftKey) void engine.redo();
          else void engine.undo();
        } else if (lower === 'y') {
          event.preventDefault();
          void engine.redo();
        } else if (lower === 'c') {
          event.preventDefault();
          const n = engine.copySelection();
          showToast(n > 0 ? `Copied ${n} layer${n === 1 ? '' : 's'}.` : 'Nothing selected to copy.');
        } else if (lower === 'x') {
          event.preventDefault();
          const n = engine.copySelection();
          if (n > 0) engine.deleteSelection();
        } else if (lower === 'v') {
          event.preventDefault();
          void engine.pasteClipboard().then((ok) => ok || showToast('Clipboard is empty.', 'error'));
        } else if (lower === 'd') {
          event.preventDefault();
          void engine.duplicateSelection();
        } else if (lower === 'a') {
          event.preventDefault();
          void engine.selectAll();
        } else if (lower === 'g') {
          event.preventDefault();
          if (event.shiftKey) engine.ungroupSelection();
          else engine.groupSelection();
        } else if (lower === 's') {
          event.preventDefault();
          void engine.saveNow(true).then(() => showToast('Saved to this browser. Use Export to download a copy.'));
        } else if (key === ']' || key === '}') {
          event.preventDefault();
          const ids = engine.getSnapshot().selectedIds;
          const primary = ids[ids.length - 1];
          if (primary) {
            if (event.shiftKey) engine.bringToFront(primary);
            else engine.bringForward(primary);
          }
        } else if (key === '[' || key === '{') {
          event.preventDefault();
          const ids = engine.getSnapshot().selectedIds;
          const primary = ids[ids.length - 1];
          if (primary) {
            if (event.shiftKey) engine.sendToBack(primary);
            else engine.sendBackward(primary);
          }
        } else if (key === '0') {
          event.preventDefault();
          engine.fitArtboard();
        } else if (key === '1') {
          event.preventDefault();
          engine.zoomToActual();
        } else if (key === '=' || key === '+') {
          event.preventDefault();
          engine.zoomBy(1.2);
        } else if (key === '-') {
          event.preventDefault();
          engine.zoomBy(1 / 1.2);
        }
        return;
      }
      if (key === 'Delete' || key === 'Backspace') {
        event.preventDefault();
        engine.deleteSelection();
        return;
      }
      if (key.startsWith('Arrow')) {
        event.preventDefault();
        const step = event.shiftKey ? 10 : 1;
        if (key === 'ArrowLeft') engine.nudgeSelection(-step, 0);
        if (key === 'ArrowRight') engine.nudgeSelection(step, 0);
        if (key === 'ArrowUp') engine.nudgeSelection(0, -step);
        if (key === 'ArrowDown') engine.nudgeSelection(0, step);
        return;
      }
      if (key === '0') {
        engine.fitArtboard();
        return;
      }
      if (key === '1' && !event.shiftKey) {
        engine.zoomToActual();
        return;
      }
      if (key === '+' || key === '=') {
        engine.zoomBy(1.2);
        return;
      }
      if (key === '-') {
        engine.zoomBy(1 / 1.2);
        return;
      }
      const toolKey = key.toLowerCase();
      const match = TOOLS.find((tool) => tool.key.toLowerCase() === toolKey);
      if (match && !event.altKey) {
        engine.setTool(match.id);
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === 'Space' && spaceHeld.current) {
        spaceHeld.current = false;
        engine.setSpaceHeld(false);
      }
    };
    const onBlur = () => {
      if (spaceHeld.current) {
        spaceHeld.current = false;
        engine.setSpaceHeld(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [engine, showToast]);

  /* -------------------------------------------------- save on tab close */
  useEffect(() => {
    if (!engine) return;
    const onBeforeUnload = () => {
      engine.flushPending();
      void engine.saveNow(true);
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [engine]);

  /* -------------------------------------------------------- context menu */
  useEffect(() => {
    if (!contextMenu) return;
    const close = () => setContextMenu(null);
    window.addEventListener('pointerdown', close);
    window.addEventListener('wheel', close, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', close);
      window.removeEventListener('wheel', close);
    };
  }, [contextMenu]);

  /* ------------------------------------------------------------ exporting */
  const doExport = useCallback(async (kind: ExportKind, multiplier = 1, quality = 0.92, options: ExportExtra = {}) => {
    const inst = engineRef.current;
    if (!inst) return;
    try {
      let filename = '';
      if (kind === 'png' || kind === 'jpeg' || kind === 'webp') filename = inst.exportRaster(kind, multiplier, quality);
      else if (kind === 'svg') filename = inst.exportSvg();
      else if (kind === 'pdf') filename = inst.exportPdf(Math.max(1, Math.min(3, Math.round(multiplier))));
      else if (kind === 'gif') {
        const result = await inst.exportGif({ delayMs: options.delayMs ?? 500, scale: multiplier });
        showToast(
          `Exported ${result.filename} — ${result.frames} frame${result.frames === 1 ? '' : 's'}, ${result.width} × ${result.height} px, ${formatBytes(result.bytes)}.`,
        );
        setExportOpen(false);
        return;
      } else filename = await inst.exportProjectJson();
      showToast(`Exported ${filename}`);
      setExportOpen(false);
    } catch (error) {
      console.error(error);
      showToast(error instanceof Error ? `Export failed: ${error.message}` : 'Export failed.', 'error');
    }
  }, [showToast]);

  const doExportAll = useCallback(
    async (kind: 'png' | 'jpeg' | 'webp', multiplier = 1, quality = 0.92) => {
      const inst = engineRef.current;
      if (!inst) return;
      try {
        const files = await inst.exportAllPages(kind, multiplier, quality);
        showToast(`Exported ${files.length} page${files.length === 1 ? '' : 's'} as ${kind.toUpperCase()}.`);
        setExportOpen(false);
      } catch (error) {
        console.error(error);
        showToast(error instanceof Error ? `Batch export failed: ${error.message}` : 'Batch export failed.', 'error');
      }
    },
    [showToast],
  );

  const importJson = useCallback(async (file: File) => {
    const inst = engineRef.current;
    if (!inst) return;
    try {
      const text = await file.text();
      const { warnings } = await inst.importProjectJson(text);
      refreshProjects();
      showToast(warnings.length > 0 ? `Project imported with ${warnings.length} note${warnings.length === 1 ? '' : 's'}: ${warnings[0]}` : `Imported “${file.name}”.`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'That project file could not be imported.', 'error');
    }
  }, [refreshProjects, showToast]);

  /* ------------------------------------------------------- drag and drop */
  const onDragOver = (event: DragEvent) => {
    if (event.dataTransfer?.types.includes('Files')) {
      event.preventDefault();
      setDragging(true);
    }
  };
  const onDragLeave = (event: DragEvent) => {
    if (event.currentTarget === event.target) setDragging(false);
  };
  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    if (event.dataTransfer?.files && event.dataTransfer.files.length > 0) {
      const files = Array.from(event.dataTransfer.files);
      const json = files.find((file) => file.name.toLowerCase().endsWith('.json') || file.type === 'application/json');
      if (json && files.length === 1) {
        void importJson(json);
        return;
      }
      void uploadFiles(event.dataTransfer.files, true);
    }
  };

  const onCanvasContext = (event: ReactMouseEvent) => {
    event.preventDefault();
    const inst = engineRef.current;
    if (!inst) return;
    const snap = inst.getSnapshot();
    setContextMenu({ x: Math.min(event.clientX, window.innerWidth - 220), y: Math.min(event.clientY, window.innerHeight - 320), hasSelection: snap.selectedCount > 0 });
  };

  const zoomLabel = snapshot ? `${Math.round(snapshot.viewport.zoom * 100)}%` : '100%';
  const saveLabel = snapshot?.saveState === 'saved' ? 'Saved locally' : snapshot?.saveState === 'saving' ? 'Saving…' : 'Unsaved changes';

  const ruler = useMemo(() => {
    // tick positions are derived from the viewport transform; recompute on resize / zoom
    void rulerTick;
    if (!snapshot || canvasElSize.w === 0) return { h: [] as { x: number; label: string; major: boolean }[], v: [] as { y: number; label: string; major: boolean }[] };
    const { zoom, tx, ty } = snapshot.viewport;
    // choose a step so labels stay readable at any zoom
    const targetPx = 70;
    const rawStep = targetPx / zoom;
    const pow = 10 ** Math.floor(Math.log10(rawStep));
    const candidates = [1, 2, 5, 10];
    const step = candidates.map((c) => c * pow).find((c) => c >= rawStep) ?? 10 * pow;
    const small = step / 5;
    const h: { x: number; label: string; major: boolean }[] = [];
    const v: { y: number; label: string; major: boolean }[] = [];
    const startX = Math.floor((0 - tx) / zoom / small) * small;
    const endX = (canvasElSize.w - tx) / zoom;
    for (let value = startX; value <= endX; value += small) {
      const x = value * zoom + tx;
      if (x < -2 || x > canvasElSize.w + 2) continue;
      const major = Math.abs(value / step - Math.round(value / step)) < 1e-6;
      h.push({ x, label: String(Math.round(value)), major });
    }
    const startY = Math.floor((0 - ty) / zoom / small) * small;
    const endY = (canvasElSize.h - ty) / zoom;
    for (let value = startY; value <= endY; value += small) {
      const y = value * zoom + ty;
      if (y < -2 || y > canvasElSize.h + 2) continue;
      const major = Math.abs(value / step - Math.round(value / step)) < 1e-6;
      v.push({ y, label: String(Math.round(value)), major });
    }
    return { h, v };
  }, [snapshot, canvasElSize, rulerTick]);

  /* --------------------------------------------------------- command palette */
  const commands = useMemo<Command[]>(() => {
    const inst = () => engineRef.current;
    const openPanel = (tab: LeftTab) => {
      setLeftTab(tab);
      setLeftOpen(true);
    };
    const openInspector = (tab: InspectorTab) => {
      setInspTab(tab);
      setInspOpen(true);
    };
    return [
      { id: 'tool-select', group: 'Tools', label: 'Select & move tool', hint: 'V', keywords: 'pointer arrow', run: () => inst()?.setTool('select') },
      { id: 'tool-hand', group: 'Tools', label: 'Hand / pan tool', hint: 'H', keywords: 'move canvas', run: () => inst()?.setTool('hand') },
      { id: 'tool-rect', group: 'Tools', label: 'Rectangle tool', hint: 'R', keywords: 'draw shape', run: () => inst()?.setTool('rect') },
      { id: 'tool-ellipse', group: 'Tools', label: 'Ellipse tool', hint: 'O', keywords: 'circle draw shape', run: () => inst()?.setTool('ellipse') },
      { id: 'tool-line', group: 'Tools', label: 'Line tool', hint: 'L', run: () => inst()?.setTool('line') },
      { id: 'tool-brush', group: 'Tools', label: 'Brush tool', hint: 'B', keywords: 'paint draw', run: () => inst()?.setTool('brush') },
      { id: 'panel-templates', group: 'Panels', label: 'Open Templates panel', keywords: 'layouts designs', run: () => openPanel('templates') },
      { id: 'panel-elements', group: 'Panels', label: 'Open Elements panel', keywords: 'shapes collage grid photo frames', run: () => openPanel('elements') },
      { id: 'panel-text', group: 'Panels', label: 'Open Text panel', keywords: 'type heading font presets', run: () => openPanel('text') },
      { id: 'panel-uploads', group: 'Panels', label: 'Open Uploads and stock photos', keywords: 'openverse images pictures search', run: () => openPanel('uploads') },
      { id: 'panel-backgrounds', group: 'Panels', label: 'Open Backgrounds panel', keywords: 'gradient pattern colour', run: () => openPanel('backgrounds') },
      { id: 'panel-brand', group: 'Panels', label: 'Open Brand kit panel', keywords: 'palette logo fonts colours', run: () => openPanel('brand') },
      { id: 'panel-projects', group: 'Panels', label: 'Open Projects panel', keywords: 'saved files', run: () => openPanel('projects') },
      { id: 'panel-ai', group: 'Panels', label: 'Open AI Studio', keywords: 'generate assistant critique', run: () => openPanel('ai') },
      { id: 'insp-design', group: 'Inspector', label: 'Show Design inspector', keywords: 'properties size position', run: () => openInspector('design') },
      { id: 'insp-layers', group: 'Inspector', label: 'Show Layers inspector', keywords: 'stack order', run: () => openInspector('layers') },
      { id: 'insp-photo', group: 'Inspector', label: 'Open Photo Lab', keywords: 'filters looks enhance background crop', run: () => openInspector('photo') },
      { id: 'zoom-in', group: 'View', label: 'Zoom in', hint: '+', run: () => inst()?.zoomBy(1.2) },
      { id: 'zoom-out', group: 'View', label: 'Zoom out', hint: '−', run: () => inst()?.zoomBy(1 / 1.2) },
      { id: 'zoom-fit', group: 'View', label: 'Fit artboard to screen', hint: '0', run: () => inst()?.fitArtboard() },
      { id: 'zoom-100', group: 'View', label: 'Zoom to 100%', hint: '1', keywords: 'actual size', run: () => inst()?.zoomToActual() },
      { id: 'zoom-centre', group: 'View', label: 'Centre artboard', hint: 'Shift + 0', run: () => inst()?.centerArtboard() },
      { id: 'toggle-left', group: 'View', label: 'Toggle left panel', keywords: 'sidebar hide show', run: () => setLeftOpen((value) => !value) },
      { id: 'toggle-right', group: 'View', label: 'Toggle right inspector', keywords: 'sidebar hide show', run: () => setInspOpen((value) => !value) },
      { id: 'undo', group: 'Edit', label: 'Undo', hint: 'Ctrl + Z', run: () => void inst()?.undo() },
      { id: 'redo', group: 'Edit', label: 'Redo', hint: 'Ctrl + Shift + Z', run: () => void inst()?.redo() },
      { id: 'duplicate', group: 'Edit', label: 'Duplicate selection', hint: 'Ctrl + D', keywords: 'copy clone', run: () => void inst()?.duplicateSelection() },
      { id: 'delete', group: 'Edit', label: 'Delete selection', hint: 'Delete', keywords: 'remove trash', run: () => inst()?.deleteSelection() },
      { id: 'group', group: 'Edit', label: 'Group selection', hint: 'Ctrl + G', run: () => inst()?.groupSelection() },
      { id: 'ungroup', group: 'Edit', label: 'Ungroup selection', hint: 'Ctrl + Shift + G', run: () => void inst()?.ungroupSelection() },
      { id: 'select-all', group: 'Edit', label: 'Select all layers', hint: 'Ctrl + A', run: () => inst()?.selectAll() },
      { id: 'copy', group: 'Edit', label: 'Copy selection', hint: 'Ctrl + C', run: () => inst()?.copySelection() },
      { id: 'paste', group: 'Edit', label: 'Paste', hint: 'Ctrl + V', run: () => void inst()?.pasteClipboard() },
      { id: 'save', group: 'File', label: 'Save now', keywords: 'autosave browser', run: () => void inst()?.saveNow(true).then(() => showToast('Saved to this browser.')) },
      { id: 'export', group: 'File', label: 'Export design…', hint: 'PNG · JPEG · WebP · SVG · PDF · JSON', keywords: 'download png pdf svg jpg', run: () => setExportOpen(true) },
      { id: 'new', group: 'File', label: 'New blank design', keywords: 'create project', run: () => setNewOpen(true) },
      { id: 'import', group: 'File', label: 'Import project file…', keywords: 'open myriad json', run: () => fileInputRef.current?.click() },
      { id: 'shortcuts', group: 'Help', label: 'Show keyboard shortcuts', hint: '?', keywords: 'keys help', run: () => setShortcutsOpen(true) },
    ];
  }, [showToast]);

  if (bootError) {
    return (
      <div className="editor-fatal">
        <h1>The editor could not start</h1>
        <p>{bootError}</p>
        <a className="btn btn-primary" href="#/">Back to the home page</a>
      </div>
    );
  }

  return (
    <div className="editor-shell">
      {/* ------------------------------------------------------------- top bar */}
      <header className="editor-topbar">
        <div className="topbar-left">
          <Logo compact href="#/" />
          <span className="topbar-divider" />
          <button type="button" className="icon-btn topbar-toggle" onClick={() => setLeftOpen((value) => !value)} title="Toggle left panel" aria-label="Toggle left panel" aria-pressed={leftOpen}>
            <PanelLeft size={17} />
          </button>
          {snapshot && (
            <input
              className="project-name-input"
              value={snapshot.name}
              maxLength={80}
              onChange={(event) => engine?.setName(event.target.value)}
              aria-label="Project name"
              spellCheck={false}
            />
          )}
        </div>
        <div className="topbar-center">
          <button type="button" className="icon-btn" disabled={!snapshot?.canUndo} onClick={() => void engine?.undo()} title="Undo (Ctrl/Cmd + Z)" aria-label="Undo">
            <Undo2 size={17} />
          </button>
          <button type="button" className="icon-btn" disabled={!snapshot?.canRedo} onClick={() => void engine?.redo()} title="Redo (Ctrl/Cmd + Shift + Z)" aria-label="Redo">
            <Redo2 size={17} />
          </button>
          <span className="topbar-divider" />
          <button type="button" className="icon-btn" onClick={() => engine?.zoomBy(1 / 1.2)} title="Zoom out (-)" aria-label="Zoom out">
            <ZoomOut size={17} />
          </button>
          <button type="button" className="zoom-readout" onClick={() => engine?.zoomToActual()} title="Zoom to 100% (1)">
            {zoomLabel}
          </button>
          <button type="button" className="icon-btn" onClick={() => engine?.zoomBy(1.2)} title="Zoom in (+)" aria-label="Zoom in">
            <ZoomIn size={17} />
          </button>
          <button type="button" className="btn btn-ghost btn-sm topbar-fit" onClick={() => engine?.fitArtboard()} title="Fit artboard (0)">
            <Maximize size={14} /> Fit
          </button>
          <span className="topbar-dimensions" title="Artboard size in pixels">
            {snapshot ? `${snapshot.width} × ${snapshot.height}` : '—'}
          </span>
        </div>
        <div className="topbar-right">
          <span className={`save-status ${snapshot?.saveState ?? 'saved'}`} title="Projects autosave to this browser">
            {snapshot?.saveState === 'saving' ? <LoaderCircle size={13} className="spin" /> : snapshot?.saveState === 'saved' ? <Check size={13} /> : <span className="status-dot warning" />}
            <span className="save-label">{saveLabel}</span>
          </span>
          <button type="button" className="icon-btn topbar-palette" onClick={() => setPaletteOpen(true)} title="Command palette (Ctrl + K)" aria-label="Open command palette">
            <Search size={17} />
          </button>
          <button type="button" className="icon-btn" onClick={() => setShortcutsOpen(true)} title="Keyboard shortcuts" aria-label="Keyboard shortcuts">
            <Keyboard size={17} />
          </button>
          <button type="button" className="icon-btn topbar-toggle" onClick={() => setInspOpen((value) => !value)} title="Toggle inspector" aria-label="Toggle inspector" aria-pressed={inspOpen}>
            <PanelRight size={17} />
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setExportOpen(true)} disabled={!ready}>
            <Download size={15} /> Export <ChevronDown size={13} />
          </button>
        </div>
      </header>

      {/* ------------------------------------------------------------- body */}
      <div className="editor-body">
        {leftOpen && (
          <div className="left-column">
            {engine && snapshot && (
              <LeftPanel
                snapshot={snapshot}
                engine={engine}
                tab={leftTab}
                onTab={setLeftTab}
                projects={projects}
                onUseTemplate={(id) => void useTemplate(id)}
                onUseGeneratedTemplate={(tpl) => void useGeneratedTemplate(tpl)}
                onOpenProject={(id) => void openProject(id)}
                onDeleteProject={(id) => void removeProject(id)}
                onDuplicateProject={(id) => void duplicateProject(id)}
                onNewProject={() => setNewOpen(true)}
                onUploadFiles={(files) => void uploadFiles(files)}
                aiConfig={aiConfig}
                onAiConfig={setAiConfig}
                onToast={showToast}
                onCloseMobile={() => setLeftOpen(false)}
              />
            )}
          </div>
        )}

        <main className="stage-column">
          {/* floating tool palette */}
          <div className="tool-palette" role="toolbar" aria-label="Canvas tools">
            {TOOLS.map((tool) => (
              <button
                key={tool.id}
                type="button"
                className={snapshot?.tool === tool.id ? 'active' : ''}
                onClick={() => engine?.setTool(tool.id)}
                title={`${tool.label} (${tool.key})`}
                aria-label={tool.label}
                aria-pressed={snapshot?.tool === tool.id}
              >
                <tool.icon size={17} strokeWidth={1.9} />
              </button>
            ))}
          </div>

          <div
            ref={stageRef}
            className={`canvas-stage${snapshot?.tool === 'hand' ? ' tool-hand' : ''}${snapshot && snapshot.tool !== 'select' && snapshot.tool !== 'hand' ? ' tool-draw' : ''}${dragging ? ' is-dragging' : ''}`}
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onDrop={onDrop}
            onContextMenu={(event) => event.preventDefault()}
          >
            {/* rulers */}
            <div className="ruler ruler-h" aria-hidden="true">
              {ruler.h.map((tick, index) => (
                <span key={`h${index}`} className={tick.major ? 'tick major' : 'tick'} style={{ left: tick.x }}>
                  {tick.major && <em>{tick.label}</em>}
                </span>
              ))}
            </div>
            <div className="ruler ruler-v" aria-hidden="true">
              {ruler.v.map((tick, index) => (
                <span key={`v${index}`} className={tick.major ? 'tick major' : 'tick'} style={{ top: tick.y }}>
                  {tick.major && <em>{tick.label}</em>}
                </span>
              ))}
            </div>
            <div className="ruler-corner" aria-hidden="true" />

            <div ref={hostRef} className="canvas-host" onContextMenu={onCanvasContext}>
              <canvas ref={canvasRef} />
              {snapshot && snapshot.showGrid && <div className="grid-overlay" aria-hidden="true" style={{ backgroundSize: `${snapshot.gridSize * snapshot.viewport.zoom}px ${snapshot.gridSize * snapshot.viewport.zoom}px`, backgroundPosition: `${snapshot.viewport.tx}px ${snapshot.viewport.ty}px` }} />}
              {snapshot?.showGuides && snapshot.guides.length > 0 && (
                <div className="guides-overlay" aria-hidden="true">
                  {snapshot.guides.map((guide, index) =>
                    guide.axis === 'x' ? (
                      <span key={`gx${index}`} className="snap-guide vertical" style={{ left: guide.value * snapshot.viewport.zoom + snapshot.viewport.tx }} />
                    ) : (
                      <span key={`gy${index}`} className="snap-guide horizontal" style={{ top: guide.value * snapshot.viewport.zoom + snapshot.viewport.ty }} />
                    ),
                  )}
                </div>
              )}
              {!ready && (
                <div className="canvas-loading">
                  <LoaderCircle size={22} className="spin" />
                  <span>Warming up the forge…</span>
                </div>
              )}
              {pendingTemplate && !ready && <span className="sr-only">Loading template {pendingTemplate.title}</span>}
              {dragging && (
                <div className="drop-overlay">
                  <ImageIcon size={30} />
                  <strong>Drop images to upload &amp; place</strong>
                  <span>or drop a .myriad.json project to import it</span>
                </div>
              )}
            </div>

            {/* page tabs */}
            {snapshot && snapshot.pages.length > 0 && (
              <div className="page-strip" aria-label="Pages">
                {snapshot.pages.map((page, index) => (
                  <button
                    key={page.id}
                    type="button"
                    className={page.id === snapshot.activePageId ? 'active' : ''}
                    onClick={() => void engine?.switchPage(page.id)}
                    title={page.name}
                  >
                    <span>{index + 1}</span>
                    {page.name}
                  </button>
                ))}
                <button type="button" className="page-add" onClick={() => void engine?.addPage()} title="Add a page" aria-label="Add a page">
                  <Plus size={14} />
                </button>
              </div>
            )}

            {/* zoom bar */}
            <div className="zoombar">
              <button type="button" className="icon-btn tiny" onClick={() => engine?.zoomBy(1 / 1.2)} title="Zoom out" aria-label="Zoom out">
                <ZoomOut size={15} />
              </button>
              <input
                type="range"
                min={4}
                max={400}
                step={1}
                value={Math.round((snapshot?.viewport.zoom ?? 1) * 100)}
                onChange={(event) => engine?.setZoom(Number(event.target.value) / 100)}
                aria-label="Zoom level"
              />
              <button type="button" className="icon-btn tiny" onClick={() => engine?.zoomBy(1.2)} title="Zoom in" aria-label="Zoom in">
                <ZoomIn size={15} />
              </button>
              <span className="zoom-value">{zoomLabel}</span>
              <button type="button" className="icon-btn tiny" onClick={() => engine?.fitArtboard()} title="Fit artboard (0)" aria-label="Fit artboard">
                <Maximize size={14} />
              </button>
            </div>

            {/* grid / snap toggles */}
            {snapshot && (
              <div className="canvas-toggles">
                <button type="button" className={snapshot.showGrid ? 'active' : ''} onClick={() => engine?.setGridSettings({ showGrid: !snapshot.showGrid })} title="Show grid" aria-pressed={snapshot.showGrid}>
                  <Grid3x3 size={15} /> Grid
                </button>
                <button type="button" className={snapshot.snapToGrid ? 'active' : ''} onClick={() => engine?.setGridSettings({ snapToGrid: !snapshot.snapToGrid })} title="Snap to grid" aria-pressed={snapshot.snapToGrid}>
                  <Magnet size={15} /> Snap
                </button>
              </div>
            )}
          </div>

          {/* brush options bar */}
          {snapshot && snapshot.tool === 'brush' && (
            <div className="brush-bar">
              <Pencil size={15} />
              <label>
                <span>Colour</span>
                <input type="color" value={/^#[0-9a-fA-F]{6}$/.test(snapshot.brush.color) ? snapshot.brush.color : '#ff6a3d'} onChange={(event) => engine?.setBrush({ color: event.target.value })} />
              </label>
              <label>
                <span>Size</span>
                <input type="range" min={1} max={120} value={snapshot.brush.size} onChange={(event) => engine?.setBrush({ size: Number(event.target.value) })} />
                <output>{Math.round(snapshot.brush.size)} px</output>
              </label>
              <label>
                <span>Opacity</span>
                <input type="range" min={5} max={100} value={Math.round(snapshot.brush.opacity * 100)} onChange={(event) => engine?.setBrush({ opacity: Number(event.target.value) / 100 })} />
                <output>{Math.round(snapshot.brush.opacity * 100)}%</output>
              </label>
              <span className="brush-hint">Brush strokes become vector paths you can select, restyle or delete.</span>
            </div>
          )}
        </main>

        {inspOpen && snapshot && engine && (
          <div className="insp-column">
            <Inspector engine={engine} snapshot={snapshot} tab={inspTab} onTab={setInspTab} onToast={showToast} />
          </div>
        )}
      </div>

      {/* hidden file input for imports */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void importJson(file);
          event.target.value = '';
        }}
      />

      {/* ------------------------------------------------------------- toast */}
      {toast && (
        <div key={toast.id} className={`toast ${toast.tone}`} role="status" aria-live="polite">
          <span>{toast.message}</span>
          <button type="button" className="icon-btn tiny" onClick={() => setToast(null)} aria-label="Dismiss notification">
            <X size={14} />
          </button>
        </div>
      )}

      {/* ------------------------------------------------------- context menu */}
      {contextMenu && snapshot && engine && (
        <div className="context-menu" style={{ left: contextMenu.x, top: contextMenu.y }} role="menu" onPointerDown={(event) => event.stopPropagation()}>
          {contextMenu.hasSelection ? (
            <>
              <button type="button" role="menuitem" onClick={() => { engine.copySelection(); setContextMenu(null); }}><Copy size={14} /> Copy <kbd>Ctrl C</kbd></button>
              <button type="button" role="menuitem" onClick={() => { void engine.duplicateSelection(); setContextMenu(null); }}><Layers size={14} /> Duplicate <kbd>Ctrl D</kbd></button>
              <button type="button" role="menuitem" disabled={snapshot.selectedCount < 2} onClick={() => { engine.groupSelection(); setContextMenu(null); }}><Layers size={14} /> Group <kbd>Ctrl G</kbd></button>
              <button type="button" role="menuitem" disabled={snapshot.active?.kind !== 'group'} onClick={() => { engine.ungroupSelection(); setContextMenu(null); }}><Layers size={14} /> Ungroup <kbd>Ctrl ⇧ G</kbd></button>
              <span className="menu-sep" />
              <button type="button" role="menuitem" disabled={!snapshot.active} onClick={() => { const id = snapshot.selectedIds[snapshot.selectedIds.length - 1]; if (id) engine.bringToFront(id); setContextMenu(null); }}><ChevronDown size={14} className="flip-v" /> Bring to front</button>
              <button type="button" role="menuitem" disabled={!snapshot.active} onClick={() => { const id = snapshot.selectedIds[snapshot.selectedIds.length - 1]; if (id) engine.sendToBack(id); setContextMenu(null); }}><ChevronDown size={14} /> Send to back</button>
              <span className="menu-sep" />
              <button type="button" role="menuitem" className="danger" onClick={() => { engine.deleteSelection(); setContextMenu(null); }}><Trash2 size={14} /> Delete <kbd>Del</kbd></button>
            </>
          ) : (
            <>
              <button type="button" role="menuitem" onClick={() => { void engine.pasteClipboard(); setContextMenu(null); }}><Copy size={14} /> Paste <kbd>Ctrl V</kbd></button>
              <button type="button" role="menuitem" onClick={() => { void engine.selectAll(); setContextMenu(null); }}><MousePointer2 size={14} /> Select all <kbd>Ctrl A</kbd></button>
              <span className="menu-sep" />
              <button type="button" role="menuitem" onClick={() => { engine.zoomToActual(); setContextMenu(null); }}><ZoomIn size={14} /> Zoom to 100%</button>
              <button type="button" role="menuitem" onClick={() => { engine.fitArtboard(); setContextMenu(null); }}><Maximize size={14} /> Fit artboard</button>
              <button type="button" role="menuitem" onClick={() => { engine.setGridSettings({ showGrid: !snapshot.showGrid }); setContextMenu(null); }}><Grid3x3 size={14} /> {snapshot.showGrid ? 'Hide' : 'Show'} grid</button>
            </>
          )}
        </div>
      )}

      {/* --------------------------------------------------------- export modal */}
      {exportOpen && snapshot && (
        <div className="modal-backdrop" onClick={() => setExportOpen(false)}>
          <div className="modal export-modal" role="dialog" aria-modal="true" aria-labelledby="export-title" onClick={(event) => event.stopPropagation()}>
            <ExportDialog snapshot={snapshot} engine={engine} onExport={doExport} onExportAll={(kind, multiplier, quality) => void doExportAll(kind, multiplier, quality)} onClose={() => setExportOpen(false)} onImport={() => fileInputRef.current?.click()} />
          </div>
        </div>
      )}

      {paletteOpen && <CommandPalette commands={commands} onClose={() => setPaletteOpen(false)} />}

      {/* ------------------------------------------------------ shortcuts modal */}
      {shortcutsOpen && (
        <div className="modal-backdrop" onClick={() => setShortcutsOpen(false)}>
          <div className="modal shortcuts-modal" role="dialog" aria-modal="true" aria-labelledby="shortcuts-title" onClick={(event) => event.stopPropagation()}>
            <div className="modal-head">
              <div>
                <h2 id="shortcuts-title">Keyboard shortcuts</h2>
                <p>On Windows and Linux use Ctrl; on macOS use Cmd.</p>
              </div>
              <button type="button" className="icon-btn" onClick={() => setShortcutsOpen(false)} aria-label="Close shortcuts">
                <X size={17} />
              </button>
            </div>
            <div className="shortcuts-grid">
              {SHORTCUTS.map((group) => (
                <section key={group.group}>
                  <h3>{group.group}</h3>
                  {group.items.map(([keys, label]) => (
                    <div key={keys} className="shortcut-row">
                      <span>{label}</span>
                      <kbd>{keys}</kbd>
                    </div>
                  ))}
                </section>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------ new project modal */}
      {newOpen && (
        <div className="modal-backdrop" onClick={() => setNewOpen(false)}>
          <div className="modal new-modal" role="dialog" aria-modal="true" aria-labelledby="new-title" onClick={(event) => event.stopPropagation()}>
            <NewProjectDialog onClose={() => setNewOpen(false)} onCreate={(width, height, name) => void newBlank(width, height, name)} />
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------ export dialog */

type ExportKind = 'png' | 'jpeg' | 'webp' | 'svg' | 'pdf' | 'gif' | 'json';
interface ExportExtra {
  /** GIF only: how long each page stays on screen, in milliseconds. */
  delayMs?: number;
}

const GIF_DELAYS = [
  { ms: 200, label: 'Fast — 0.2 s per frame' },
  { ms: 500, label: 'Brisk — 0.5 s per frame' },
  { ms: 800, label: 'Steady — 0.8 s per frame' },
  { ms: 1200, label: 'Relaxed — 1.2 s per frame' },
  { ms: 2000, label: 'Slow — 2 s per frame' },
];

const GIF_MAX_EDGE_PX = 720;

function ExportDialog({
  snapshot,
  engine,
  onExport,
  onExportAll,
  onClose,
  onImport,
}: {
  snapshot: EditorSnapshot;
  engine: EditorEngine | null;
  onExport: (kind: ExportKind, multiplier?: number, quality?: number, options?: ExportExtra) => void | Promise<void>;
  onExportAll: (kind: 'png' | 'jpeg' | 'webp', multiplier?: number, quality?: number) => void;
  onClose: () => void;
  onImport: () => void;
}) {
  const [format, setFormat] = useState<ExportKind>('png');
  const [scale, setScale] = useState(1);
  const [quality, setQuality] = useState(92);
  const [delay, setDelay] = useState(500);
  const [busy, setBusy] = useState(false);
  const [allPages, setAllPages] = useState(false);
  const pageCount = snapshot.pages.length;
  const batch = allPages && pageCount > 1 && (format === 'png' || format === 'jpeg' || format === 'webp');
  const [preview, setPreview] = useState('');
  useEffect(() => {
    try {
      setPreview(engine?.previewImage(640) ?? '');
    } catch {
      setPreview('');
    }
  }, [engine]);
  const isRaster = format === 'png' || format === 'jpeg' || format === 'webp';
  const isGif = format === 'gif';
  const outW = Math.round(snapshot.width * scale);
  const outH = Math.round(snapshot.height * scale);
  const gifFit = Math.min(1, GIF_MAX_EDGE_PX / Math.max(snapshot.width, snapshot.height));
  const gifW = Math.max(1, Math.round(snapshot.width * gifFit));
  const gifH = Math.max(1, Math.round(snapshot.height * gifFit));
  const formats: { id: ExportKind; label: string; hint: string }[] = [
    { id: 'png', label: 'PNG', hint: 'Lossless raster · keeps transparency' },
    { id: 'jpeg', label: 'JPEG', hint: 'Smaller file · solid background' },
    { id: 'webp', label: 'WebP', hint: 'Modern web format · small & sharp' },
    { id: 'gif', label: 'GIF', hint: 'Animated · pages play as frames' },
    { id: 'svg', label: 'SVG', hint: 'Vector export · shapes & text stay vectors' },
    { id: 'pdf', label: 'PDF', hint: 'Single page at artboard size' },
    { id: 'json', label: 'Project JSON', hint: 'Editable MYRIAD project with pages, uploads & brand kit' },
  ];
  const current = formats.find((item) => item.id === format)!;
  const run = async (action: () => void | Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await action();
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <div className="modal-head">
        <div>
          <h2 id="export-title">Export “{snapshot.name}”</h2>
          <p>Files are generated in your browser and downloaded straight to your device.</p>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close export dialog">
          <X size={17} />
        </button>
      </div>
      <div className="export-body">
        <div className="export-preview">
          {preview ? <img src={preview} alt="Preview of the current page" /> : <span>Preview unavailable</span>}
        </div>
        <div className="export-options">
          <div className="export-formats" role="radiogroup" aria-label="Export format">
            {formats.map((item) => (
              <button key={item.id} type="button" role="radio" aria-checked={format === item.id} className={format === item.id ? 'active' : ''} onClick={() => setFormat(item.id)}>
                <strong>{item.label}</strong>
                <small>{item.hint}</small>
              </button>
            ))}
          </div>
          {isRaster && (
            <>
              <label className="field-label" htmlFor="export-scale">Resolution</label>
              <select id="export-scale" className="select-input full" value={scale} onChange={(event) => setScale(Number(event.target.value))}>
                <option value={0.5}>0.5× — {Math.round(snapshot.width * 0.5)} × {Math.round(snapshot.height * 0.5)} px</option>
                <option value={1}>1× — {snapshot.width} × {snapshot.height} px (artboard size)</option>
                <option value={2}>2× — {snapshot.width * 2} × {snapshot.height * 2} px (high resolution)</option>
                <option value={3}>3× — {snapshot.width * 3} × {snapshot.height * 3} px</option>
              </select>
            </>
          )}
          {isGif && (
            <>
              <label className="field-label" htmlFor="export-gif-delay">Time per frame</label>
              <select id="export-gif-delay" className="select-input full" value={delay} onChange={(event) => setDelay(Number(event.target.value))}>
                {GIF_DELAYS.map((item) => (
                  <option key={item.ms} value={item.ms}>
                    {item.label}
                  </option>
                ))}
              </select>
              <p className="micro-note">
                {pageCount > 1
                  ? `Each of your ${pageCount} pages becomes one frame, played in order and looping forever.`
                  : 'This project has one page, so the GIF will be a single still image. Add pages with the page strip under the canvas to make it move.'}{' '}
                Frames are capped at {GIF_MAX_EDGE_PX} px on the long edge so encoding stays quick and files stay small.
              </p>
            </>
          )}
          {format === 'pdf' && (
            <>
              <label className="field-label" htmlFor="export-pdf-scale">Sharpness</label>
              <select id="export-pdf-scale" className="select-input full" value={scale === 1 ? 2 : scale} onChange={(event) => setScale(Number(event.target.value))}>
                <option value={1}>Standard (1×)</option>
                <option value={2}>High (2×)</option>
                <option value={3}>Maximum (3×)</option>
              </select>
            </>
          )}
          {(format === 'jpeg' || format === 'webp') && (
            <label className="export-quality">
              <span className="field-label">Quality — {quality}%</span>
              <input type="range" min={40} max={100} value={quality} onChange={(event) => setQuality(Number(event.target.value))} />
            </label>
          )}
          {isRaster && pageCount > 1 && (
            <label className="export-toggle">
              <input type="checkbox" checked={allPages} onChange={(event) => setAllPages(event.target.checked)} />
              <span>
                <strong>Export all {pageCount} pages</strong>
                <small>One file per page, named with the page number and title. Your open page is restored afterwards.</small>
              </span>
            </label>
          )}
          <p className="export-summary">
            <strong>{current.label}</strong> · {current.hint}
            {isRaster ? ` · ${outW} × ${outH} px` : ''}
            {isGif ? ` · ${pageCount} frame${pageCount === 1 ? '' : 's'} · ${gifW} × ${gifH} px · ${(delay / 1000).toFixed(delay % 1000 === 0 ? 0 : 1)} s each` : ''}
            {batch ? ` · ${pageCount} files` : ''}
          </p>
          <div className="btn-row">
            {batch ? (
              <button type="button" className="btn btn-primary grow" disabled={busy} onClick={() => void run(() => onExportAll(format as 'png' | 'jpeg' | 'webp', scale, quality / 100))}>
                <Download size={16} /> {busy ? 'Preparing…' : `Download ${pageCount} ${current.label} files`}
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary grow"
                disabled={busy}
                onClick={() => void run(() => onExport(format, format === 'pdf' ? (scale === 1 ? 2 : scale) : scale, quality / 100, { delayMs: delay }))}
              >
                <Download size={16} /> {busy ? 'Preparing…' : `Download ${current.label}`}
              </button>
            )}
          </div>
          <div className="export-import">
            <button type="button" className="btn btn-secondary btn-sm full" onClick={onImport}>
              <FileJson size={15} /> Import a .myriad.json project…
            </button>
            <p className="micro-note"><FileUp size={12} /> Importing replaces the open canvas with the file&apos;s pages. Export the current project first if you want to keep it.</p>
          </div>
        </div>
      </div>
    </>
  );
}

/* --------------------------------------------------------- new project modal */

function NewProjectDialog({ onClose, onCreate }: { onClose: () => void; onCreate: (width: number, height: number, name: string) => void }) {
  const [name, setName] = useState('Untitled design');
  const [presetId, setPresetId] = useState('ig-post');
  const preset = SIZE_PRESETS.find((item) => item.id === presetId) ?? SIZE_PRESETS[0];
  const [width, setWidth] = useState(String(preset.width));
  const [height, setHeight] = useState(String(preset.height));
  const pick = (id: string) => {
    setPresetId(id);
    const next = SIZE_PRESETS.find((item) => item.id === id);
    if (next && next.id !== 'custom') {
      setWidth(String(next.width));
      setHeight(String(next.height));
    }
  };
  const w = Math.round(Math.min(8000, Math.max(16, Number(width) || preset.width)));
  const h = Math.round(Math.min(8000, Math.max(16, Number(height) || preset.height)));
  return (
    <>
      <div className="modal-head">
        <div>
          <h2 id="new-title">New blank design</h2>
          <p>Pick a format, name it, and start with a clean artboard.</p>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close new design dialog">
          <X size={17} />
        </button>
      </div>
      <div className="new-body">
        <label className="field-label" htmlFor="new-name">Project name</label>
        <input id="new-name" className="text-input" value={name} maxLength={80} onChange={(event) => setName(event.target.value)} />
        <label className="field-label" htmlFor="new-preset">Format</label>
        <select id="new-preset" className="select-input full" value={presetId} onChange={(event) => pick(event.target.value)}>
          {SIZE_PRESETS.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label} — {item.width} × {item.height}
            </option>
          ))}
        </select>
        <div className="new-size-row">
          <label className="num-field wide">
            <span>W</span>
            <input type="number" min={16} max={8000} value={width} onChange={(event) => { setWidth(event.target.value); setPresetId('custom'); }} />
            <em>px</em>
          </label>
          <label className="num-field wide">
            <span>H</span>
            <input type="number" min={16} max={8000} value={height} onChange={(event) => { setHeight(event.target.value); setPresetId('custom'); }} />
            <em>px</em>
          </label>
        </div>
        <p className="micro-note">New designs inherit your brand kit. Sizes from 16 to 8000 px per side.</p>
        <div className="btn-row">
          <button type="button" className="btn btn-primary grow" onClick={() => onCreate(w, h, name)}>
            <Plus size={16} /> Create design
          </button>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </>
  );
}

export { formatBytes };

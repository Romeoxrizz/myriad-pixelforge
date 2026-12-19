import { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Crop,
  Download,
  FileJson,
  Frame,
  Image as ImageIcon,
  Layers,
  LockKeyhole,
  MoveDiagonal2,
  Palette,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Type,
  Wand2,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { TemplateArt } from '../components/TemplateArt';
import { TEMPLATES, TEMPLATE_CATEGORIES, getTemplate, type TemplateCategory } from '../lib/templates';

const heroPoster = getTemplate('ember-poster') ?? TEMPLATES[0];
const heroStory = getTemplate('live-tonight-story') ?? TEMPLATES[1];

const featureMap = [
  {
    icon: MoveDiagonal2,
    title: 'A canvas that keeps up.',
    body: 'Pan, zoom, marquee-select, resize and rotate on a crisp fabric surface. Smart snapping tugs edges and centres into place against the artboard and other layers.',
    className: 'feature-canvas',
    accent: 'Ember',
  },
  {
    icon: Layers,
    title: 'Layers, properly.',
    body: 'Rename, hide, lock and reorder every object. Select one layer or many, then group, align, flip, nudge and duplicate.',
    className: 'feature-layers',
    accent: 'Volt',
  },
  {
    icon: SlidersHorizontal,
    title: 'A photo lab in the sidebar.',
    body: 'Non-destructive brightness, contrast, exposure, saturation, hue, blur, grain and pixelate on any image. Trim edges without leaving the canvas.',
    className: 'feature-photo',
    accent: 'Sky',
  },
  {
    icon: Frame,
    title: 'Templates with a point of view.',
    body: 'Sixteen original starting points across posters, stories, decks, product cards and more. Every element is editable, movable and yours to break.',
    className: 'feature-templates',
    accent: 'Blush',
  },
  {
    icon: Download,
    title: 'Exports that actually export.',
    body: 'Real PNG, JPEG, WebP and SVG at up to 4×, vector PDF, and a portable project JSON that reopens with layers, pages and uploads intact.',
    className: 'feature-export',
    accent: 'Gold',
  },
  {
    icon: Sparkles,
    title: 'Your AI. Your key. Optional.',
    body: 'Plug in any OpenAI-compatible endpoint to draft layouts, suggest palettes or critique a canvas. No key? Every editor feature still works.',
    className: 'feature-ai',
    accent: 'Violet',
  },
];

const workflow = [
  { n: '01', title: 'Pick a format', body: 'Start blank or from a template. Resize later without starting over.' },
  { n: '02', title: 'Compose', body: 'Type, shapes, images, layers. Snap the big moves, then sweat the small ones.' },
  { n: '03', title: 'Tune it', body: 'Kerning, leading, corner radius, gradient background, blend mode, shadow, Photo Lab.' },
  { n: '04', title: 'Ship it', body: 'PNG, JPG, WebP, SVG, PDF or project JSON. Saved locally, no account needed.' },
];

const heroTools = [Frame, Type, ImageIcon, Crop, Sparkles, Palette];

function TemplateCard({ id, index, wide = false }: { id: string; index: number; wide?: boolean }) {
  const template = getTemplate(id);
  if (!template) return null;
  return (
    <a className={`tpl-card${wide ? ' wide' : ''}`} href={`#/editor?template=${template.id}`} aria-label={`Use the ${template.title} template`}>
      <div className="tpl-thumb">
        <TemplateArt template={template} />
        <span className="tpl-open">
          Use template <ArrowUpRight size={15} />
        </span>
      </div>
      <div className="tpl-meta">
        <span className="tpl-index">{String(index + 1).padStart(2, '0')}</span>
        <div>
          <h3>{template.title}</h3>
          <p>{template.category}</p>
        </div>
        <span className="tpl-size">
          {template.width} × {template.height}
        </span>
      </div>
    </a>
  );
}

export function Landing() {
  const [filter, setFilter] = useState<'All' | TemplateCategory>('All');
  const filtered = useMemo(() => (filter === 'All' ? TEMPLATES : TEMPLATES.filter((tpl) => tpl.category === filter)), [filter]);
  const heroTemplates = useMemo(() => ['ember-poster', 'taste-is-attention-quote', 'aura-product-card', 'live-tonight-story', '48h-sale-ad'], []);

  return (
    <div className="landing">
      <div className="landing-noise" aria-hidden="true" />
      <header className="landing-nav">
        <Logo />
        <nav className="nav-links" aria-label="Primary">
          <a href="#features">Capabilities</a>
          <a href="#templates">Templates</a>
          <a href="#workflow">Workflow</a>
          <a href="#open-source">Open source</a>
        </nav>
        <div className="nav-actions">
          <a className="nav-text-link" href="#open-source">
            MIT licensed
          </a>
          <a className="btn btn-primary btn-sm" href="#/editor">
            Open the forge <ArrowUpRight size={16} />
          </a>
        </div>
      </header>

      <main>
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-glow glow-a" aria-hidden="true" />
          <div className="hero-glow glow-b" aria-hidden="true" />
          <div className="hero-copy">
            <div className="eyebrow">
              <span className="status-dot" /> Local-first creative studio <span className="eyebrow-sep">/</span> v0.4
            </div>
            <h1 id="hero-title">
              Make something
              <br />
              <span className="hero-serif">unreasonably</span>
              <br />
              <span className="hero-outline">good.</span>
            </h1>
            <p className="hero-lede">
              MYRIAD PIXELFORGE is a serious design and image-editing workspace that opens in your browser in under a second. Compose on a real
              canvas, edit photos, wrangle layers, start from sharp templates and export usable files before your coffee cools.
            </p>
            <div className="hero-actions">
              <a className="btn btn-primary btn-lg" href="#/editor">
                Open the forge <ArrowRight size={18} />
              </a>
              <a className="btn btn-secondary btn-lg" href="#templates">
                Pick a template — 30 seconds
              </a>
            </div>
            <ul className="hero-proof">
              <li>
                <Check size={15} /> No account
              </li>
              <li>
                <Check size={15} /> Free &amp; open source
              </li>
              <li>
                <Check size={15} /> Projects stay on your device
              </li>
            </ul>
          </div>

          <div className="hero-visual" aria-label="Preview of the MYRIAD PIXELFORGE editor">
            <div className="hero-editor">
              <div className="he-topbar">
                <div className="he-dots">
                  <i />
                  <i />
                  <i />
                </div>
                <span className="he-file">
                  ember-poster <em>/ Page 1</em>
                </span>
                <div className="he-top-actions">
                  <span className="he-chip">
                    <MoveDiagonal2 size={12} /> 1080 × 1350
                  </span>
                  <span className="he-chip solid">Share</span>
                </div>
              </div>
              <div className="he-body">
                <div className="he-rail">
                  {heroTools.map((Icon, index) => (
                    <span key={index} className={index === 0 ? 'active' : ''}>
                      <Icon size={16} />
                    </span>
                  ))}
                </div>
                <div className="he-workspace">
                  <div className="he-workspace-grid" />
                  <div className="he-art-wrap">
                    <div className="he-art-shadow" />
                    <div className="he-art">
                      <TemplateArt template={heroPoster} />
                    </div>
                    <span className="he-tag tag-snap">Snap · centre</span>
                    <span className="he-tag tag-font">Syne · 220 / 800</span>
                    <span className="he-tag tag-export">
                      <Download size={12} /> PNG 2× ready
                    </span>
                  </div>
                  <div className="he-zoombar">
                    <span>−</span>
                    <span>72%</span>
                    <span>+</span>
                  </div>
                </div>
                <div className="he-panel">
                  <div className="he-panel-tabs">
                    <span className="active">Design</span>
                    <span>Layers</span>
                  </div>
                  <div className="he-panel-block">
                    <small>POSITION</small>
                    <div className="he-fields">
                      <span>
                        <em>X</em> 56
                      </span>
                      <span>
                        <em>Y</em> 520
                      </span>
                      <span>
                        <em>W</em> 980
                      </span>
                      <span>
                        <em>H</em> 378
                      </span>
                    </div>
                  </div>
                  <div className="he-panel-block">
                    <small>TYPOGRAPHY</small>
                    <div className="he-font-row">
                      <b>Syne</b>
                      <span>ExtraBold</span>
                    </div>
                    <div className="he-fields three">
                      <span>220</span>
                      <span>86%</span>
                      <span>−8</span>
                    </div>
                  </div>
                  <div className="he-panel-block">
                    <small>FILL</small>
                    <div className="he-color-row">
                      <i style={{ background: '#f4efe5' }} />
                      <span>#F4EFE5</span>
                    </div>
                  </div>
                  <div className="he-panel-block">
                    <small>LAYERS</small>
                    {['MAKE NOISE.', 'Ember sun', 'Ticket pill', 'Artboard'].map((name, index) => (
                      <div key={name} className={`he-layer${index === 0 ? ' selected' : ''}`}>
                        <span>
                          {index === 0 ? <Type size={12} /> : index === 3 ? <Frame size={12} /> : <Layers size={12} />}
                          {name}
                        </span>
                        <i />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
            <div className="hero-float-card float-a">
              <span className="float-icon">
                <Wand2 size={17} />
              </span>
              <div>
                <strong>Template loaded</strong>
                <small>14 editable layers, zero lock-in</small>
              </div>
            </div>
            <div className="hero-float-card float-b">
              <TemplateArt template={heroStory} />
            </div>
            <div className="hero-float-card float-c">
              <span className="float-icon lime">
                <ShieldCheck size={17} />
              </span>
              <div>
                <strong>Autosaved locally</strong>
                <small>IndexedDB · no upload</small>
              </div>
            </div>
          </div>
        </section>

        <section className="ticker" aria-label="Design formats supported">
          <div className="ticker-track">
            {['POSTERS', 'STORIES', 'THUMBNAILS', 'PITCH DECKS', 'FLYERS', 'PRODUCT CARDS', 'LOGOS', 'BUSINESS CARDS', 'WEB BANNERS', 'DOCUMENTS'].map(
              (item) => (
                <span key={item}>
                  {item} <i>✦</i>
                </span>
              ),
            )}
          </div>
        </section>

        <section className="section features" id="features">
          <div className="section-head">
            <div>
              <span className="kicker">01 — What is inside</span>
              <h2>
                A real editing tool,
                <br />
                <span className="serif-thin">not a slideshow with text boxes.</span>
              </h2>
            </div>
            <p>
              We studied the workflows that make professional creative software feel fast — direct manipulation, layered thinking, non-destructive
              adjustments, predictable shortcuts — and rebuilt them for the open web.
            </p>
          </div>

          <div className="feature-grid">
            {featureMap.map((feature) => (
              <article key={feature.title} className={`feature-card ${feature.className}`}>
                <div className="feature-card-top">
                  <span className="feature-icon">
                    <feature.icon size={20} />
                  </span>
                  <span className="feature-accent">{feature.accent}</span>
                </div>
                <h3>{feature.title}</h3>
                <p>{feature.body}</p>
                <FeatureVisual kind={feature.className} />
              </article>
            ))}
          </div>
        </section>

        <section className="section templates-section" id="templates">
          <div className="section-head">
            <div>
              <span className="kicker">02 — Starting points</span>
              <h2>
                Sixteen ways to skip
                <br />
                <span className="serif-thin">the blank page.</span>
              </h2>
            </div>
            <p>
              Original, editable templates built from the same objects you get on the canvas — no flattened pictures. Pick one and it opens as a fresh
              project, sized and layered, ready for your words.
            </p>
          </div>

          <div className="template-filters" role="tablist" aria-label="Filter templates by category">
            {TEMPLATE_CATEGORIES.map((category) => (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={filter === category}
                className={filter === category ? 'active' : ''}
                onClick={() => setFilter(category)}
              >
                {category}
              </button>
            ))}
          </div>

          <div className="template-grid">
            {filtered.map((template, index) => (
              <TemplateCard key={template.id} id={template.id} index={index} />
            ))}
          </div>
          <div className="template-foot">
            <span>
              Showing {filtered.length} of {TEMPLATES.length} templates
            </span>
            <a className="text-link" href="#/editor">
              Or start with a blank canvas <ArrowRight size={15} />
            </a>
          </div>
        </section>

        <section className="section showcase-band" aria-label="Template showcase">
          <div className="showcase-track">
            {heroTemplates.map((id, index) => (
              <a key={id} href={`#/editor?template=${id}`} className="showcase-card" style={{ transform: `rotate(${index % 2 === 0 ? -1.4 : 1.2}deg)` }}>
                <TemplateCard id={id} index={index} />
              </a>
            ))}
          </div>
        </section>

        <section className="section workflow" id="workflow">
          <div className="section-head compact">
            <div>
              <span className="kicker">03 — The flow</span>
              <h2>
                From idea to <span className="serif-thin">export</span>
                <br />
                without the busywork.
              </h2>
            </div>
          </div>
          <ol className="workflow-grid">
            {workflow.map((step) => (
              <li key={step.n}>
                <span className="step-number">{step.n}</span>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </li>
            ))}
          </ol>
          <div className="shortcut-row" aria-label="Keyboard shortcuts">
            <span>
              <kbd>V</kbd> select
            </span>
            <span>
              <kbd>T</kbd> text
            </span>
            <span>
              <kbd>R</kbd> rectangle
            </span>
            <span>
              <kbd>B</kbd> brush
            </span>
            <span>
              <kbd>Space</kbd> hand
            </span>
            <span>
              <kbd>⌘</kbd> <kbd>Z</kbd> undo
            </span>
            <span>
              <kbd>⌘</kbd> <kbd>S</kbd> save
            </span>
          </div>
        </section>

        <section className="section open-source" id="open-source">
          <div className="os-copy">
            <span className="kicker">04 — Open by design</span>
            <h2>
              Built in the open.
              <br />
              <span className="serif-thin">Yours to bend.</span>
            </h2>
            <p>
              PIXELFORGE is MIT-licensed and assembled on permissively licensed foundations: Fabric.js for the object model and renderer, React and
              TypeScript for the interface, jsPDF for vector PDF export. No proprietary fonts, stock photos or paywalled templates are bundled.
            </p>
            <ul className="os-list">
              <li>
                <LockKeyhole size={17} /> <span><strong>Local-first.</strong> Projects and uploads live in IndexedDB in your browser.</span>
              </li>
              <li>
                <FileJson size={17} /> <span><strong>Portable.</strong> Export the whole project as JSON and reopen it anywhere.</span>
              </li>
              <li>
                <Crop size={17} /> <span><strong>Yours.</strong> Clone it, fork it, ship it commercially under the MIT license.</span>
              </li>
            </ul>
            <div className="os-actions">
              <a className="btn btn-primary" href="#/editor">
                Try it now <ArrowRight size={17} />
              </a>
              <span className="os-license">
                <span className="license-dot" /> MIT License · v0.4.0
              </span>
            </div>
          </div>
          <div className="os-terminal" aria-label="Technology stack">
            <div className="os-term-bar">
              <span>
                <i />
                <i />
                <i />
              </span>
              <em>myriad-pixelforge / stack.txt</em>
            </div>
            <pre>
              <code>
                <span className="c-dim">// rendering &amp; editing</span>{'\n'}
                <span className="c-key">canvas</span>  Fabric.js <span className="c-dim">— interactive object model, SVG I/O</span>{'\n'}
                <span className="c-key">react</span>   React 19 + TypeScript <span className="c-dim">— editor shell</span>{'\n'}
                <span className="c-key">build</span>   Vite <span className="c-dim">— fast dev, small bundles</span>{'\n'}
                <span className="c-key">pdf</span>     jsPDF <span className="c-dim">— client-side export</span>{'\n'}
                {'\n'}
                <span className="c-dim">// storage</span>{'\n'}
                <span className="c-key">local</span>   IndexedDB <span className="c-dim">— autosave, projects, uploads</span>{'\n'}
                <span className="c-key">files</span>   JSON project schema <span className="c-dim">— portable + versioned</span>{'\n'}
                {'\n'}
                <span className="c-dim">// optional</span>{'\n'}
                <span className="c-key">ai</span>      any OpenAI-compatible <span className="c-dim">— off until you add a key</span>{'\n'}
                {'\n'}
                <span className="c-ok">✓ 0 trackers · 0 accounts · 0 proprietary assets</span>
              </code>
            </pre>
            <div className="os-term-foot">
              <span>
                <ShieldCheck size={14} /> License audit in <code>docs/licensing-audit.md</code>
              </span>
              <span className="c-ok">● ready</span>
            </div>
          </div>
        </section>

        <section className="final-cta">
          <div className="final-cta-star" aria-hidden="true">
            ✦
          </div>
          <span className="kicker">Your imagination. Your canvas. Your creative universe.</span>
          <h2>
            The blank page is
            <br />
            <span className="hero-serif">waiting.</span>
          </h2>
          <a className="btn btn-primary btn-xl" href="#/editor">
            Open the editor now — free forever <ArrowRight size={20} />
          </a>
          <p>No sign-up. No credit card. No install. Your first design opens in one click — start it right now.</p>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="footer-brand">
          <Logo />
          <p>An independent, open-source creative studio for the web.</p>
        </div>
        <div className="footer-cols">
          <div>
            <strong>Product</strong>
            <a href="#features">Capabilities</a>
            <a href="#templates">Templates</a>
            <a href="#workflow">Shortcuts</a>
            <a href="#/editor">Open editor</a>
          </div>
          <div>
            <strong>Built with</strong>
            <span>Fabric.js</span>
            <span>React + TypeScript</span>
            <span>Vite</span>
            <span>jsPDF</span>
          </div>
          <div>
            <strong>Open source</strong>
            <span>MIT License</span>
            <span>Contributing guide</span>
            <span>Security policy</span>
            <span>Roadmap</span>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© 2026 MYRIAD PIXELFORGE</span>
          <span>
            Made for people who care about the details <i>✦</i>
          </span>
        </div>
      </footer>
    </div>
  );
}

function FeatureVisual({ kind }: { kind: string }) {
  if (kind === 'feature-canvas') {
    return (
      <div className="fv fv-canvas" aria-hidden="true">
        <div className="fv-ruler-h" />
        <div className="fv-ruler-v" />
        <div className="fv-artboard">
          <span className="fv-sun" />
          <span className="fv-title">BIG</span>
          <span className="fv-title outline">IDEA</span>
        </div>
        <span className="fv-selection">
          <i />
          <i />
          <i />
          <i />
        </span>
        <span className="fv-guide v" />
        <span className="fv-guide h" />
        <span className="fv-zoom">100%</span>
      </div>
    );
  }
  if (kind === 'feature-layers') {
    return (
      <div className="fv fv-layers" aria-hidden="true">
        {[
          ['Type', 'Headline', 'active'],
          ['Shape', 'Ember sun', ''],
          ['Image', 'Paper texture', ''],
          ['Shape', 'Ticket pill', ''],
          ['Frame', 'Artboard', 'muted'],
        ].map(([icon, label, cls]) => (
          <div key={label} className={`fv-layer ${cls}`}>
            <span>
              <i>{icon === 'Type' ? 'T' : icon === 'Image' ? '▧' : icon === 'Frame' ? '▢' : '◇'}</i>
              {label}
            </span>
            <em>{cls === 'muted' ? 'locked' : '●'}</em>
          </div>
        ))}
      </div>
    );
  }
  if (kind === 'feature-photo') {
    return (
      <div className="fv fv-photo" aria-hidden="true">
        <div className="fv-photo-pane before">
          <TemplateArt template={TEMPLATES[2]} />
          <span>Before</span>
        </div>
        <div className="fv-photo-divider">
          <span>↔</span>
        </div>
        <div className="fv-photo-pane after">
          <TemplateArt template={TEMPLATES[2]} />
          <span>After</span>
        </div>
        <div className="fv-slider">
          <span>Exposure</span>
          <i>
            <b />
          </i>
          <em>+18</em>
        </div>
      </div>
    );
  }
  if (kind === 'feature-templates') {
    return (
      <div className="fv fv-templates" aria-hidden="true">
        {['ember-poster', 'atelier-flyer', 'slow-mornings-story', 'aura-product-card'].map((id, index) => (
          <div key={id} style={{ transform: `rotate(${[-6, -1, 4, 9][index]}deg) translateY(${[12, 0, 8, 18][index]}px)` }}>
            {getTemplate(id) && <TemplateArt template={getTemplate(id)!} />}
          </div>
        ))}
      </div>
    );
  }
  if (kind === 'feature-export') {
    return (
      <div className="fv fv-export" aria-hidden="true">
        {['PNG', 'JPG', 'WEBP', 'SVG', 'PDF', 'JSON'].map((format, index) => (
          <span key={format} className={index === 0 ? 'active' : ''}>
            {format}
            {index === 0 && <Check size={12} />}
          </span>
        ))}
        <div className="fv-export-bar">
          <i />
          <span>Rendering 2160 × 2700 at 2×…</span>
          <em>done</em>
        </div>
      </div>
    );
  }
  return (
    <div className="fv fv-ai" aria-hidden="true">
      <div className="fv-ai-line">
        <span className="fv-ai-dot" /> <span>Describe a layout…</span>
        <em>“A midnight launch poster for a synth club”</em>
      </div>
      <div className="fv-ai-result">
        <span>
          <Wand2 size={13} /> 11 elements proposed
        </span>
        <span className="fv-ai-chip">Review</span>
        <span className="fv-ai-chip ghost">Insert</span>
      </div>
      <div className="fv-ai-foot">Optional · OpenAI-compatible · key kept in memory</div>
    </div>
  );
}

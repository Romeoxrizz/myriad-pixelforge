import type { TemplateDef, TemplateElement } from '../lib/templates';

function anchorFor(align: TemplateElement['align']): 'start' | 'middle' | 'end' {
  if (align === 'center') return 'middle';
  if (align === 'right') return 'end';
  return 'start';
}

function textX(el: TemplateElement): number {
  if (el.align === 'center') return el.x + el.w / 2;
  if (el.align === 'right') return el.x + el.w;
  return el.x;
}

/** Renders a template as crisp vector artwork for galleries, loud previews and empty states. */
export function TemplateArt({ template, className, label }: { template: TemplateDef; className?: string; label?: string }) {
  const { width, height } = template;
  return (
    <svg
      className={className ?? 'template-art'}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={label ?? `${template.title} template preview`}
      preserveAspectRatio="xMidYMid meet"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect x="0" y="0" width={width} height={height} fill={template.background} />
      {template.elements.map((el, index) => {
        const opacity = el.opacity ?? 1;
        if (el.type === 'rect') {
          return (
            <rect
              key={index}
              x={el.x}
              y={el.y}
              width={el.w}
              height={el.h}
              rx={el.rx ?? 0}
              fill={el.fill ?? 'none'}
              stroke={el.stroke ?? 'none'}
              strokeWidth={el.strokeWidth ?? 0}
              opacity={opacity}
            />
          );
        }
        if (el.type === 'ellipse') {
          return (
            <ellipse
              key={index}
              cx={el.x + el.w / 2}
              cy={el.y + el.h / 2}
              rx={el.w / 2}
              ry={el.h / 2}
              fill={el.fill ?? 'none'}
              stroke={el.stroke ?? 'none'}
              strokeWidth={el.strokeWidth ?? 0}
              opacity={opacity}
            />
          );
        }
        if (el.type === 'line') {
          return (
            <line
              key={index}
              x1={el.x}
              y1={el.y}
              x2={el.x + el.w}
              y2={el.y + el.h}
              stroke={el.stroke ?? '#000'}
              strokeWidth={el.strokeWidth ?? 2}
              strokeLinecap="round"
              opacity={opacity}
            />
          );
        }
        const size = el.size ?? 32;
        const lineHeight = el.lineHeight ?? 1.16;
        const lines = (el.text ?? '').split('\n');
        const x = textX(el);
        return (
          <text
            key={index}
            x={x}
            y={el.y + size * 0.82}
            fill={el.fill ?? '#000'}
            fontFamily={`'${el.font ?? 'Manrope'}', sans-serif`}
            fontSize={size}
            fontWeight={el.weight ?? 500}
            fontStyle={el.italic ? 'italic' : 'normal'}
            textAnchor={anchorFor(el.align)}
            letterSpacing={el.letterSpacing ?? 0}
            opacity={opacity}
            style={{ fontKerning: 'normal' }}
          >
            {lines.map((line, lineIndex) => (
              <tspan key={lineIndex} x={x} dy={lineIndex === 0 ? 0 : size * lineHeight}>
                {line || ' '}
              </tspan>
            ))}
          </text>
        );
      })}
    </svg>
  );
}

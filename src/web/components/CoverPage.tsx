import { useId } from 'react';
import { SIZES } from '../../shared/tokens.ts';
import type { Cover, Frame, SizeKey } from '../../shared/types.ts';

export const coverLogo = '/defaults/velyb-cover-logo.png';
export const coverDefaults = { logoColor: '#ffffff', strokeColor: '#202020', strokeWidth: 0, textColor: '#ffffff', fontSize: 48 };

export function CoverPage({ frame, cover, size, branch, width, exportKey }: {
  frame: Frame; cover?: Cover; size: SizeKey; branch?: string | null; width?: number; exportKey?: string;
}) {
  const filter = useId();
  const style = { ...coverDefaults, ...cover };
  const sz = SIZES[size];
  const height = 1080 * sz.h / sz.w;
  return <svg data-export={exportKey} role="img" aria-label={`${sz.label} 표지 ${branch ?? ''}`}
    width={width ?? sz.w} height={width ? width * sz.h / sz.w : sz.h}
    viewBox={`0 0 1080 ${height}`} style={{ display: 'block', background: '#808080' }}>
    {cover?.[size] && <image href={cover[size]!} width={1080} height={height} preserveAspectRatio="xMidYMid slice" />}
    <defs><filter id={filter} colorInterpolationFilters="sRGB">
      <feMorphology in="SourceAlpha" operator="dilate" radius={style.strokeWidth} result="outline" />
      <feFlood floodColor={style.strokeColor} /><feComposite in2="outline" operator="in" result="stroke" />
      <feFlood floodColor={style.logoColor} /><feComposite in2="SourceAlpha" operator="in" />
      <feMerge>{style.strokeWidth > 0 && <feMergeNode in="stroke" />}<feMergeNode /></feMerge>
    </filter></defs>
    {/* 원본 로고의 투명 여백을 빼면 왼쪽 40, 위 30에 폭 202로 놓인다. */}
    {frame !== 'c' && <image href={coverLogo} x={-19} y={-92} width={320} height={320} filter={`url(#${filter})`} />}
    <text x={1040} y={69} dominantBaseline="central" textAnchor="end" fill={style.textColor}
      fontFamily="LINE Seed JP, sans-serif" fontWeight={700} fontSize={style.fontSize}>{branch}</text>
  </svg>;
}

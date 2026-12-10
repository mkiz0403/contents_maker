import { memo } from 'react';
import { SIZES } from '../../shared/tokens.ts';
import type { Frame, SizeKey, TextSizes, Theme } from '../../shared/types.ts';
import { pageHtml, type LaidPage } from '../engine/render.ts';

interface Props { theme: Theme; textSizes: TextSizes; frame: Frame; size: SizeKey; page: LaidPage; exportKey?: string }

/** 가격표 한 장을 1:1 크기로 그린다(PNG 저장용 화면). 편집 화면의 미리보기·작은 그림도 같은 pageHtml을 쓴다. */
export const PcPage = memo(function PcPage({ theme, textSizes, frame, size, page, exportKey }: Props) {
  const sz = SIZES[size];
  return <div data-export={exportKey} style={{ width: sz.w, height: sz.h }} dangerouslySetInnerHTML={{ __html: pageHtml(theme, textSizes, frame, size, page) }} />;
});

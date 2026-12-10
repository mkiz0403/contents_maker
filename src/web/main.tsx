import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// 글꼴은 로컬 번들만 쓴다(오프라인에서도 같은 결과)
import '@fontsource/line-seed-jp/400.css';
import '@fontsource/line-seed-jp/700.css';
import '@fontsource/noto-sans-jp/400.css';
import '@fontsource/noto-sans-jp/500.css';
import '@fontsource/noto-sans-jp/700.css';
// 글자 종류별 글꼴 고르기(2026-12-10): 어느 글꼴이든 시술 내용(400)·가격 구분·주석(500)에 쓸 수 있게 굵기를 더 불러온다.
// 파일은 글자 묶음별로 나뉘어 있어 실제로 그 글꼴을 고를 때만 받는다. LINE Seed JP에는 500이 없어 400으로 그린다
import '@fontsource/montserrat/400.css';
import '@fontsource/montserrat/500.css';
import '@fontsource/montserrat/700.css';
import '@fontsource/shippori-mincho-b1/400.css';
import '@fontsource/shippori-mincho-b1/500.css';
import '@fontsource/shippori-mincho-b1/700.css';
// 화면 글꼴(Pretendard)도 로컬 묶음이다. 가격표 글꼴과는 이름이 달라 측정에 영향을 주지 않는다
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import './proto.css';
import './engine/pc.css';
import { App } from './App.tsx';

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

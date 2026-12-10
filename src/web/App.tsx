import { RenderPage } from './pages/RenderPage.tsx';
import { ProtoApp } from './proto/ProtoApp.tsx';

// 주소: 편집 화면은 하나뿐이다(1단계 「시트 붙여넣기」로 바로 연다). #/render/7 은 PNG 저장용 화면이다.
const renderId = () => { const m = /^#\/?render\/(\d+)/.exec(window.location.hash); return m ? Number(m[1]) : 0; };

export function App() {
  const id = renderId(); // 서버의 Chromium이 처음부터 이 주소로 연다. 편집 화면은 주소를 바꾸지 않는다
  return id ? <RenderPage projectId={id} /> : <ProtoApp />;
}

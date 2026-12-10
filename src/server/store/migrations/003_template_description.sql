-- 템플릿 설명 한 줄(편집 화면 「선택한 템플릿」 칸 · 새 작업 · 템플릿 탭에 보인다). 2026-12-10.
-- 이미 있는 템플릿은 틀에 맞는 기본 문장으로 채운다(shared/kinds.ts의 FRAME_INFO.desc와 같은 문장).
ALTER TABLE templates ADD COLUMN description TEXT NOT NULL DEFAULT '';
UPDATE templates SET description = CASE frame
  WHEN 'a' THEN '카테고리 띠가 있는 템플릿'
  WHEN 'b' THEN '항목마다 카드가 있는 템플릿'
  WHEN 'c' THEN '2단 리스트 템플릿'
  ELSE '' END;

-- 템플릿 종류(메뉴판·운영시간…). 종류 목록은 코드(shared/kinds.ts)가 정한다. 기존 템플릿은 모두 메뉴판이다.
ALTER TABLE templates ADD COLUMN kind TEXT NOT NULL DEFAULT 'menu';

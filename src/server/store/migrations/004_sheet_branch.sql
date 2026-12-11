-- 예전 작업에 연결된 지점이 정리한 시트와 다르면 같은 클리닉의 등록 지점으로 맞춘다.
UPDATE projects AS p
SET branch_id = b.id
FROM branches AS b
WHERE p.clinic_id = b.clinic_id
  AND p.branch_id <> b.id
  AND b.name_ja = json_extract(CASE WHEN json_valid(p.sheet_json) THEN p.sheet_json END, '$.branch');

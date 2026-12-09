-- LEV-T-3 HITL — read only (SELECT only). Settles P-9 and P-10.
-- Run on TEST and/or PROD. Paste back the result grids only (no credentials, no host names).
-- Packages: the four ITSM-1833 packages + the other CSV packages.
-- `result_innovation_package_id` holds result.id, so the codes are resolved through `result`.

-- Q1 — per active element: role, link rows that reach an active type-7 evidence (per level), and the 4 legacy columns
SELECT
  r.result_code,
  r.id                                  AS result_id,
  r.version_id,
  rbip.result_by_innovation_package_id  AS rbip_id,
  rbip.ipsr_role_id,
  (SELECT COUNT(*)
     FROM result_ip_step_three_evidence l
     JOIN evidence e ON e.id = l.evidence_id AND e.is_active = 1 AND e.evidence_type_id = 7
    WHERE l.result_by_innovation_package_id = rbip.result_by_innovation_package_id
      AND l.is_active = 1 AND l.ipsr_evidence_level = 'readiness') AS new_readiness_rows,
  (SELECT COUNT(*)
     FROM result_ip_step_three_evidence l
     JOIN evidence e ON e.id = l.evidence_id AND e.is_active = 1 AND e.evidence_type_id = 7
    WHERE l.result_by_innovation_package_id = rbip.result_by_innovation_package_id
      AND l.is_active = 1 AND l.ipsr_evidence_level = 'use')       AS new_use_rows,
  rbip.readinees_evidence_link,
  rbip.readiness_details_of_evidence,
  rbip.use_evidence_link,
  rbip.use_details_of_evidence
FROM result r
JOIN result_by_innovation_package rbip
  ON rbip.result_innovation_package_id = r.id AND rbip.is_active = 1 AND rbip.ipsr_role_id IN (1, 2)
WHERE r.is_active = 1
  AND r.result_code IN (28859, 28866, 28886, 28904, 7949, 28849, 28871, 28889)
ORDER BY r.result_code, r.version_id, rbip.ipsr_role_id, rbip.result_by_innovation_package_id;

-- Q2 — P-10 across ALL packages: any package with more than one active core row? (expected: 0 rows)
SELECT rbip.result_innovation_package_id AS result_id,
       COUNT(*)                          AS active_core_rows,
       GROUP_CONCAT(rbip.result_by_innovation_package_id ORDER BY rbip.result_by_innovation_package_id) AS rbip_ids
FROM result_by_innovation_package rbip
WHERE rbip.is_active = 1 AND rbip.ipsr_role_id = 1
GROUP BY rbip.result_innovation_package_id
HAVING COUNT(*) > 1;

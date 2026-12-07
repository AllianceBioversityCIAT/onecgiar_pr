-- =====================================================================================
-- NEX-T-1 step 1 (spec notifications/notifications-excel-export, ticket P2-4275)
-- Settles P-15 (whole sender/receiver rule) and P-16 (project code column).
-- READ-ONLY: SET of session variables + SELECTs only. Run on TEST (MySQL 8: CTE + window fns).
-- Credentials/hosts are NOT part of this file.
--
-- Rule under test (design.md P-11, NEX-DD-4, judgment N-1/N-2):
--   receiver = shared_inititiative_id  when is_map_to_toc = 0,  else owner_initiative_id
--   other    = the opposite side (owner when not map-to-ToC, shared when map-to-ToC)
--   if other IS NULL OR other = receiver  -> sender_type = 'Center', sender = lead Center acronym
--   else                                  -> sender_type = 'Program', sender = other side's official_code
--   lead Center (N-2): ONE row per result, results_center active with
--     (is_leading_result = 1 OR is_primary = 1); is_leading_result = 1 first, then lowest results_center.id
--
-- Scope: ALL rows of share_result_request with is_active = 1 whose result is active and
-- belongs to the phase below (no visibility/role filter: this is the full-phase set so the
-- ids can be compared one by one with the manual query).
--
-- Run order: [0a] [0b] [0c] then [1] (main). [2] is the optional P-16 probe.
-- =====================================================================================

-- ---- Header: the only parameters (literal constants) ----------------------------------
SET @phase_name = 'Reporting 2026';
SET @phase_year = 2026;
SET SESSION group_concat_max_len = 67108864;

-- ---- [0a] Version lookup: look at the candidates first (expect exactly ONE row) --------
SELECT v.id, v.phase_name, v.phase_year, v.status, v.app_module_id, v.is_active
FROM version v
WHERE v.phase_name = @phase_name
  AND v.phase_year = @phase_year
  AND v.is_active = 1;

-- ---- [0b] Resolve the version id (NULL if no match; if 0a shows more than one row, STOP) --
SET @version_id = (
  SELECT MIN(v.id)
  FROM version v
  WHERE v.phase_name = @phase_name
    AND v.phase_year = @phase_year
    AND v.is_active = 1
);

-- ---- [0c] Sanity: scope size (paste this line in the report) ---------------------------
SELECT @version_id AS version_id,
       COUNT(*)    AS active_requests_in_phase
FROM share_result_request sr
JOIN result r ON r.id = sr.result_id AND r.is_active = 1
WHERE sr.is_active = 1
  AND r.version_id = @version_id;

-- ---- [1] Draft export: one row per share_result_request ------------------------------
-- To diff in SQL (optional path, see p15_p16_compare.md) uncomment the next line, so the
-- result lands in a session-only TEMPORARY table instead of the result grid:
-- CREATE TEMPORARY TABLE tmp_nex_draft
WITH lead_center_ranked AS (
  SELECT rc.result_id,
         rc.center_id,
         ROW_NUMBER() OVER (
           PARTITION BY rc.result_id
           ORDER BY (rc.is_leading_result = 1) DESC, rc.id ASC
         ) AS rn,
         COUNT(*) OVER (PARTITION BY rc.result_id) AS n_candidates
  FROM results_center rc
  WHERE rc.is_active = 1
    AND (rc.is_leading_result = 1 OR rc.is_primary = 1)
),
lead_center AS (
  SELECT l.result_id,
         l.center_id        AS lead_center_code,
         ci.acronym         AS lead_center_acronym,
         l.n_candidates     AS lead_center_candidates
  FROM lead_center_ranked l
  LEFT JOIN clarisa_center cc       ON cc.code = l.center_id
  LEFT JOIN clarisa_institutions ci ON ci.id = cc.institutionId
  WHERE l.rn = 1
),
proj_dedup AS (
  -- one row per (result, project): results_by_projects may repeat a pair
  SELECT rbp.result_id,
         rbp.project_id,
         MAX(cp.short_name)           AS short_name,
         MAX(cp.external_project_id)  AS external_project_id,
         MAX(cp.external_code)        AS external_code
  FROM results_by_projects rbp
  JOIN clarisa_projects cp ON cp.id = rbp.project_id
  WHERE rbp.is_active = 1
  GROUP BY rbp.result_id, rbp.project_id
),
proj AS (
  -- ordered by project id; NULL becomes '' so the three lists keep the same slots
  SELECT p.result_id,
         COUNT(*) AS n_projects,
         GROUP_CONCAT(COALESCE(p.short_name, '')          ORDER BY p.project_id SEPARATOR '; ') AS p_short_name,
         GROUP_CONCAT(COALESCE(p.external_project_id, '') ORDER BY p.project_id SEPARATOR '; ') AS p_external_project_id,
         GROUP_CONCAT(COALESCE(p.external_code, '')       ORDER BY p.project_id SEPARATOR '; ') AS p_external_code
  FROM proj_dedup p
  GROUP BY p.result_id
)
SELECT
  sr.share_result_request_id                                   AS notification_id,
  sr.request_type                                              AS notification_type,
  rs.name                                                      AS notification_status,
  sr.is_map_to_toc                                             AS is_map_to_toc,
  r.result_code                                                AS result_code,
  rt.name                                                      AS result_type,
  -- raw sides (diagnostics; the rule below derives everything from these)
  io.official_code                                             AS owner_initiative_code,
  ish.official_code                                            AS shared_initiative_code,
  ireq.official_code                                           AS requester_initiative_code,
  iap.official_code                                            AS approving_initiative_code,
  -- receiver (P-11)
  CASE WHEN sr.is_map_to_toc = 1 THEN io.official_code ELSE ish.official_code END AS receiver_program_code,
  CASE WHEN sr.is_map_to_toc = 1 THEN io.name          ELSE ish.name          END AS receiver_program_name,
  -- sender (NEX-DD-4 + N-1)
  CASE
    WHEN oth.id IS NULL OR oth.id = rcv.id THEN 'Center'
    ELSE 'Program'
  END                                                          AS sender_type,
  CASE
    WHEN oth.id IS NULL OR oth.id = rcv.id THEN lc.lead_center_acronym
    ELSE oth.official_code
  END                                                          AS sender,
  CASE WHEN oth.id IS NULL OR oth.id = rcv.id THEN NULL ELSE oth.official_code END AS sender_program_code,
  CASE WHEN oth.id IS NULL OR oth.id = rcv.id THEN NULL ELSE oth.name          END AS sender_program_name,
  -- why the Center fallback fired (N-1 audit)
  (oth.id IS NULL)                                             AS fallback_other_side_null,
  (oth.id IS NOT NULL AND oth.id = rcv.id)                     AS fallback_other_equals_receiver,
  -- lead Center (N-2): exactly one per result
  lc.lead_center_code                                          AS lead_center_code,
  lc.lead_center_acronym                                       AS lead_center,
  COALESCE(lc.lead_center_candidates, 0)                       AS lead_center_candidates,
  CASE WHEN r.source = 'Result' THEN 'W1/W2' ELSE 'W3/Bilaterals' END AS funding_source,
  CONCAT_WS(' ', ub.first_name, ub.last_name)                  AS sent_by_user,
  sr.requested_date                                            AS sent_date,
  sr.aprovaed_date                                             AS response_date,
  -- P-16: the three candidate project-code columns, '; '-joined in project id order
  COALESCE(pj.n_projects, 0)                                   AS n_projects,
  pj.p_short_name                                              AS proj_short_name,
  pj.p_external_project_id                                     AS proj_external_project_id,
  pj.p_external_code                                           AS proj_external_code
FROM share_result_request sr
JOIN result r                  ON r.id = sr.result_id AND r.is_active = 1
JOIN request_status rs         ON rs.request_status_id = sr.request_status_id
JOIN result_type rt            ON rt.id = r.result_type_id
LEFT JOIN users ub             ON ub.id = sr.requested_by
LEFT JOIN clarisa_initiatives io   ON io.id   = sr.owner_initiative_id
LEFT JOIN clarisa_initiatives ish  ON ish.id  = sr.shared_inititiative_id
LEFT JOIN clarisa_initiatives ireq ON ireq.id = sr.requester_initiative_id
LEFT JOIN clarisa_initiatives iap  ON iap.id  = sr.approving_inititiative_id
-- receiver / other side as initiative rows, so the NULL / equality test is on ids
LEFT JOIN clarisa_initiatives rcv  ON rcv.id = CASE WHEN sr.is_map_to_toc = 1 THEN sr.owner_initiative_id ELSE sr.shared_inititiative_id END
LEFT JOIN clarisa_initiatives oth  ON oth.id = CASE WHEN sr.is_map_to_toc = 1 THEN sr.shared_inititiative_id ELSE sr.owner_initiative_id END
LEFT JOIN lead_center lc       ON lc.result_id = r.id
LEFT JOIN proj pj              ON pj.result_id = r.id
WHERE sr.is_active = 1
  AND r.version_id = @version_id
ORDER BY sr.share_result_request_id;

-- ---- [2] OPTIONAL, P-16 probe: which clarisa_projects column holds a manual-export code ----
-- Put one value taken from the manual file's bilateral_projects column in @probe
-- (a project code, not a secret). Several codes: run it once per code.
SET @probe = 'W-D-0523';
SELECT cp.id AS project_id, cp.short_name, cp.external_project_id, cp.external_code,
       cp.source_center_acronym, cp.organization_code, cp.is_active AS project_is_active,
       (cp.short_name          = @probe) AS match_short_name,
       (cp.external_project_id = @probe) AS match_external_project_id,
       (cp.external_code       = @probe) AS match_external_code
FROM clarisa_projects cp
WHERE cp.short_name = @probe
   OR cp.external_project_id = @probe
   OR cp.external_code = @probe;

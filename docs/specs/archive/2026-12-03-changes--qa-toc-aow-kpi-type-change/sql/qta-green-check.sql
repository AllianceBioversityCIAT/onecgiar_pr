-- ============================================================================
-- Spec changes/qa-toc-aow-kpi-type-change (QTA-T-2 / QTA-R-2 / QTA-DD-4)
-- validation_contributor_partner_P25: the ToC KPI question is mandatory again for 2026+
-- non-type-9 results (planned_result NULL returns FALSE).
--
-- MANUAL SCRIPT. Run by hand on TEST first, then on PROD at release. Never via CI or a
-- migration. DEFINER is left to the session user (no DEFINER clause).
--
-- Base = the body DEPLOYED on TEST (SHOW CREATE FUNCTION, 2026-12-02) = the PROD body plus the
-- P2-4121 Lead Center check (user decision 2026-12-02: P2-4121 goes to PROD with this script).
-- Both carry the out-of-band INC-169231 hotfix (SR-169231, applied 2026-11-24, never in a migration).
-- The ONLY change vs TEST is the QTA-GATE branch (TKG pass-on-NULL branch replaced by a
-- RETURN FALSE gate). On PROD, APPLY adds QTA-GATE and P2-4121. The phase_year DECLARE / SELECT lines keep their text but are
-- retagged QTA-GATE, so after APPLY the body holds no TKG-GATE marker.
-- Any later redefinition of this function must start from the body below.
--
-- No data change, no reopen, no bulk re-validation (S-2.5).
--
-- OPERATOR NOTES:
--  1. Run APPLY with the account that owns the PROD routines (SQL SECURITY DEFINER defaults to
--     the session user).
--  2. In DBeaver use Execute Script (Alt+X), with DELIMITER support, and make sure blank lines are
--     not treated as statement delimiters (the function body contains blank lines).
--  3. After APPLY, VERIFY must show has_qta=1, has_inc=1, has_p2=1, has_tkg=0.
--  4. The repo migrations do NOT match PROD for this function; any future redefinition starts
--     from the APPLY body of this file.
-- ============================================================================

-- APPLY
DROP FUNCTION IF EXISTS validation_contributor_partner_P25;

DELIMITER $$
CREATE FUNCTION `validation_contributor_partner_P25`(resultId BIGINT) RETURNS tinyint
    DETERMINISTIC
BEGIN

       DECLARE general_validation BOOLEAN DEFAULT TRUE;
      DECLARE lead_by_partner BOOLEAN DEFAULT NULL;
      DECLARE has_innovation_link BOOLEAN DEFAULT NULL;
      DECLARE no_applicable_partner BOOLEAN DEFAULT NULL;
      DECLARE planned_result BOOLEAN DEFAULT NULL;
      DECLARE result_id BIGINT DEFAULT NULL;
      DECLARE result_type_id BIGINT DEFAULT NULL;
      DECLARE count_institutions BIGINT DEFAULT 0;
      DECLARE institutions_ids TEXT DEFAULT NULL;
      DECLARE institutions_count_leading BIGINT DEFAULT 0;
      DECLARE center_count_leading BIGINT DEFAULT 0; -- P2-4121
      DECLARE phase_year INT DEFAULT NULL; -- QTA-GATE

      -- IRS-DD-5: load the result type BEFORE the ToC block so type 9 can bypass it.
      SELECT r.result_type_id INTO result_type_id FROM `result` r WHERE r.id = resultId AND r.is_active = TRUE;

      -- QTA-DD-4: phase year of the result, read inside the function. -- QTA-GATE
      SELECT v.phase_year INTO phase_year FROM `result` r INNER JOIN version v ON v.id = r.version_id WHERE r.id = resultId LIMIT 1; -- QTA-GATE

      IF COALESCE(result_type_id, 0) <> 9 THEN

      SELECT
        rtr.planned_result,
        valid_text(rtr.toc_progressive_narrative)
        INTO
        planned_result,
        general_validation
    FROM results_toc_result rtr
    WHERE rtr.is_active = TRUE
        AND rtr.results_id = resultId
    LIMIT 1;

      IF planned_result IS NULL AND COALESCE(phase_year, 0) >= 2026 THEN RETURN FALSE; END IF; -- QTA-GATE

      IF planned_result = FALSE THEN

          IF (NOT COALESCE(general_validation, FALSE)) THEN RETURN FALSE; END IF;

      ELSE

    SELECT
      COUNT(temp.valid) = SUM(temp.valid)
    INTO
      general_validation
    FROM
    (
      SELECT
        CAST(
          (
            (
              rtr.toc_progressive_narrative IS NULL
              OR TRIM(rtr.toc_progressive_narrative) = ''
              OR valid_text(rtr.toc_progressive_narrative)
            )
            AND rtr.toc_result_id IS NOT NULL
            AND COUNT(rtri.result_toc_result_indicator_id) > 0
            AND COALESCE(MAX(rit.contributing_indicator IS NOT NULL), 0) = 1 -- INC-169231 (0 counts as an answer, any type)
          ) AS UNSIGNED
        ) AS valid
      FROM results_toc_result rtr
        LEFT JOIN results_toc_result_indicators rtri
          ON rtri.results_toc_results_id = rtr.result_toc_result_id
         AND rtri.is_active = TRUE
         AND rtri.is_not_aplicable = FALSE
        LEFT JOIN result_indicators_targets rit
          ON rit.result_toc_result_indicator_id = rtri.result_toc_result_indicator_id
         AND rit.is_active = TRUE
        LEFT JOIN `result` r ON r.id = rtr.results_id
      WHERE rtr.results_id = resultId
        AND rtr.is_active = TRUE
        AND r.is_active = TRUE
      GROUP BY rtr.result_toc_result_id
    ) temp;


          IF (NOT COALESCE(general_validation, FALSE)) THEN RETURN FALSE; END IF;

      END IF;

      END IF;

      SELECT
          r.is_lead_by_partner,
          r.no_applicable_partner,
          r.id,
          r.result_type_id
          INTO
          lead_by_partner,
          no_applicable_partner,
          result_id,
          result_type_id
      FROM `result` r
      WHERE r.is_active = TRUE
          AND r.id = resultId;

      IF (result_id IS NULL) THEN RETURN FALSE; END IF;
      IF (no_applicable_partner IS NULL) THEN RETURN FALSE; END IF;

      -- P2-4121: 2026+ results need an active Lead Center, checked BEFORE the no_applicable_partner shortcut
      SELECT COUNT(rc.id) INTO center_count_leading
      FROM results_center rc
      WHERE rc.result_id = resultId
          AND rc.is_leading_result = TRUE
          AND rc.is_active = TRUE; -- P2-4121
      IF (center_count_leading = 0 AND COALESCE(phase_year, 0) >= 2026) THEN RETURN FALSE; END IF; -- P2-4121

      SELECT
         COUNT(rbi.id),
         GROUP_CONCAT(rbi.id)
         INTO
         count_institutions,
         institutions_ids
    FROM results_by_institution rbi
    WHERE rbi.result_id = resultId
         AND rbi.institution_roles_id = IF(result_type_id = 6, 8, 2)
         AND rbi.is_active = TRUE;

      SELECT
        COUNT(rbi.id)
        INTO
        institutions_count_leading
    FROM results_by_institution rbi
    WHERE rbi.result_id = resultId
        AND rbi.is_leading_result = TRUE
        AND rbi.is_active = TRUE;

      SELECT
          rid.has_innovation_link IS NOT NULL AND
          rid.has_innovation_link = TRUE
        INTO
        has_innovation_link
      FROM results_innovations_dev rid
      WHERE rid.results_id = resultId
          AND rid.is_active = TRUE;

      SELECT
          riu.has_innovation_link IS NOT NULL AND
          riu.has_innovation_link = TRUE OR has_innovation_link
        INTO
        has_innovation_link
      FROM results_innovations_use riu
      WHERE riu.results_id = resultId
          AND riu.is_active = TRUE;

      IF (has_innovation_link = TRUE AND COALESCE(result_type_id, 0) <> 9) THEN

          SELECT
              COUNT(*) > 0
              INTO
              general_validation
          FROM linked_result lr
          WHERE lr.origin_result_id = resultId
              AND lr.is_active = TRUE;

          IF (NOT COALESCE(general_validation, FALSE)) THEN RETURN FALSE; END IF;

      END IF;

      RETURN CASE
          WHEN no_applicable_partner = TRUE THEN TRUE
          WHEN lead_by_partner IS NULL THEN FALSE
          WHEN no_applicable_partner = FALSE AND count_institutions = 0 THEN FALSE
          WHEN (count_institutions > 0 AND count_institutions <> (
               SELECT COUNT(DISTINCT rbibdt.result_by_institution_id)
               FROM result_by_institutions_by_deliveries_type rbibdt
               WHERE rbibdt.is_active = TRUE
                   AND FIND_IN_SET(rbibdt.result_by_institution_id, institutions_ids)
           )) THEN FALSE
           WHEN institutions_count_leading <> 1 AND lead_by_partner = 1 THEN FALSE
           ELSE TRUE
           END;

END$$
DELIMITER ;

-- ROLLBACK (exact PROD body incl. INC-169231; uncomment the block and run it to restore)
-- NOTE: this block is the PROD body as of 2026-12-02 (no P2-4121). Running it on TEST also removes P2-4121.
-- DROP FUNCTION IF EXISTS validation_contributor_partner_P25;
--
-- DELIMITER $$
-- CREATE FUNCTION `validation_contributor_partner_P25`(resultId BIGINT) RETURNS tinyint
--     DETERMINISTIC
-- BEGIN
--
--        DECLARE general_validation BOOLEAN DEFAULT TRUE;
--       DECLARE lead_by_partner BOOLEAN DEFAULT NULL;
--       DECLARE has_innovation_link BOOLEAN DEFAULT NULL;
--       DECLARE no_applicable_partner BOOLEAN DEFAULT NULL;
--       DECLARE planned_result BOOLEAN DEFAULT NULL;
--       DECLARE result_id BIGINT DEFAULT NULL;
--       DECLARE result_type_id BIGINT DEFAULT NULL;
--       DECLARE count_institutions BIGINT DEFAULT 0;
--       DECLARE institutions_ids TEXT DEFAULT NULL;
--       DECLARE institutions_count_leading BIGINT DEFAULT 0;
--       DECLARE phase_year INT DEFAULT NULL; -- TKG-GATE
--
--       -- IRS-DD-5: load the result type BEFORE the ToC block so type 9 can bypass it.
--       SELECT r.result_type_id INTO result_type_id FROM `result` r WHERE r.id = resultId AND r.is_active = TRUE;
--
--       -- TKG-DD-1: phase year of the result, read inside the function. -- TKG-GATE
--       SELECT v.phase_year INTO phase_year FROM `result` r INNER JOIN version v ON v.id = r.version_id WHERE r.id = resultId LIMIT 1; -- TKG-GATE
--
--       IF COALESCE(result_type_id, 0) <> 9 THEN
--
--       SELECT
--         rtr.planned_result,
--         valid_text(rtr.toc_progressive_narrative)
--         INTO
--         planned_result,
--         general_validation
--     FROM results_toc_result rtr
--     WHERE rtr.is_active = TRUE
--         AND rtr.results_id = resultId
--     LIMIT 1;
--
--       IF planned_result IS NULL AND COALESCE(phase_year, 0) >= 2026 THEN -- TKG-GATE
--           SET general_validation = TRUE; -- TKG-GATE
--       ELSEIF planned_result = FALSE THEN
--
--           IF (NOT COALESCE(general_validation, FALSE)) THEN RETURN FALSE; END IF;
--
--       ELSE
--
--     SELECT
--       COUNT(temp.valid) = SUM(temp.valid)
--     INTO
--       general_validation
--     FROM
--     (
--       SELECT
--         CAST(
--           (
--             (
--               rtr.toc_progressive_narrative IS NULL
--               OR TRIM(rtr.toc_progressive_narrative) = ''
--               OR valid_text(rtr.toc_progressive_narrative)
--             )
--             AND rtr.toc_result_id IS NOT NULL
--             AND COUNT(rtri.result_toc_result_indicator_id) > 0
--             AND COALESCE(MAX(rit.contributing_indicator IS NOT NULL), 0) = 1 -- INC-169231 (0 counts as an answer, any type)
--           ) AS UNSIGNED
--         ) AS valid
--       FROM results_toc_result rtr
--         LEFT JOIN results_toc_result_indicators rtri
--           ON rtri.results_toc_results_id = rtr.result_toc_result_id
--          AND rtri.is_active = TRUE
--          AND rtri.is_not_aplicable = FALSE
--         LEFT JOIN result_indicators_targets rit
--           ON rit.result_toc_result_indicator_id = rtri.result_toc_result_indicator_id
--          AND rit.is_active = TRUE
--         LEFT JOIN `result` r ON r.id = rtr.results_id
--       WHERE rtr.results_id = resultId
--         AND rtr.is_active = TRUE
--         AND r.is_active = TRUE
--       GROUP BY rtr.result_toc_result_id
--     ) temp;
--
--
--           IF (NOT COALESCE(general_validation, FALSE)) THEN RETURN FALSE; END IF;
--
--       END IF;
--
--       END IF;
--
--       SELECT
--           r.is_lead_by_partner,
--           r.no_applicable_partner,
--           r.id,
--           r.result_type_id
--           INTO
--           lead_by_partner,
--           no_applicable_partner,
--           result_id,
--           result_type_id
--       FROM `result` r
--       WHERE r.is_active = TRUE
--           AND r.id = resultId;
--
--       IF (result_id IS NULL) THEN RETURN FALSE; END IF;
--       IF (no_applicable_partner IS NULL) THEN RETURN FALSE; END IF;
--
--       SELECT
--          COUNT(rbi.id),
--          GROUP_CONCAT(rbi.id)
--          INTO
--          count_institutions,
--          institutions_ids
--     FROM results_by_institution rbi
--     WHERE rbi.result_id = resultId
--          AND rbi.institution_roles_id = IF(result_type_id = 6, 8, 2)
--          AND rbi.is_active = TRUE;
--
--       SELECT
--         COUNT(rbi.id)
--         INTO
--         institutions_count_leading
--     FROM results_by_institution rbi
--     WHERE rbi.result_id = resultId
--         AND rbi.is_leading_result = TRUE
--         AND rbi.is_active = TRUE;
--
--       SELECT
--           rid.has_innovation_link IS NOT NULL AND
--           rid.has_innovation_link = TRUE
--         INTO
--         has_innovation_link
--       FROM results_innovations_dev rid
--       WHERE rid.results_id = resultId
--           AND rid.is_active = TRUE;
--
--       SELECT
--           riu.has_innovation_link IS NOT NULL AND
--           riu.has_innovation_link = TRUE OR has_innovation_link
--         INTO
--         has_innovation_link
--       FROM results_innovations_use riu
--       WHERE riu.results_id = resultId
--           AND riu.is_active = TRUE;
--
--       IF (has_innovation_link = TRUE AND COALESCE(result_type_id, 0) <> 9) THEN
--
--           SELECT
--               COUNT(*) > 0
--               INTO
--               general_validation
--           FROM linked_result lr
--           WHERE lr.origin_result_id = resultId
--               AND lr.is_active = TRUE;
--
--           IF (NOT COALESCE(general_validation, FALSE)) THEN RETURN FALSE; END IF;
--
--       END IF;
--
--       RETURN CASE
--           WHEN no_applicable_partner = TRUE THEN TRUE
--           WHEN lead_by_partner IS NULL THEN FALSE
--           WHEN no_applicable_partner = FALSE AND count_institutions = 0 THEN FALSE
--           WHEN (count_institutions > 0 AND count_institutions <> (
--                SELECT COUNT(DISTINCT rbibdt.result_by_institution_id)
--                FROM result_by_institutions_by_deliveries_type rbibdt
--                WHERE rbibdt.is_active = TRUE
--                    AND FIND_IN_SET(rbibdt.result_by_institution_id, institutions_ids)
--            )) THEN FALSE
--            WHEN institutions_count_leading <> 1 AND lead_by_partner = 1 THEN FALSE
--            ELSE TRUE
--            END;
--
-- END$$
-- DELIMITER ;

-- VERIFY (read-only). Expected after APPLY: has_qta = 1, has_inc = 1, has_p2 = 1, has_tkg = 0.
-- Expected after ROLLBACK: has_qta = 0, has_inc = 1, has_p2 = 0, has_tkg = 1.
SELECT ROUTINE_DEFINITION LIKE '%QTA-GATE%' AS has_qta,
       ROUTINE_DEFINITION LIKE '%INC-169231%' AS has_inc,
       ROUTINE_DEFINITION LIKE '%P2-4121%' AS has_p2,
       ROUTINE_DEFINITION LIKE '%TKG-GATE%' AS has_tkg
FROM information_schema.ROUTINES
WHERE ROUTINE_SCHEMA = DATABASE() AND ROUTINE_NAME = 'validation_contributor_partner_P25';

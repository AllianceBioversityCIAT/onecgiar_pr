-- BLOQUE 3 (modo MANUAL, misma pestana que el bloque 2). Despues: COMMIT solo si todo OK; si no, ROLLBACK.
SELECT 'BEFORE' AS snapshot, SUM(IFNULL(a.n,0)) AS actors_section2, SUM(IFNULL(o2.n,0)) AS orgs_section2,
       SUM(IFNULL(o5.n,0)) AS orgs_role_not5, SUM(IFNULL(m.n,0)) AS measures_section2
FROM tmp_iu26_qual q
LEFT JOIN (SELECT result_id rid, COUNT(*) n FROM result_actors WHERE is_active = 1 AND section_id = 2 GROUP BY result_id) a ON a.rid = q.result_id
LEFT JOIN (SELECT results_id rid, COUNT(*) n FROM results_by_institution_type WHERE is_active = 1 AND section_id = 2 GROUP BY results_id) o2 ON o2.rid = q.result_id
LEFT JOIN (SELECT results_id rid, COUNT(*) n FROM results_by_institution_type WHERE is_active = 1 AND institution_roles_id <> 5 GROUP BY results_id) o5 ON o5.rid = q.result_id
LEFT JOIN (SELECT result_id rid, COUNT(*) n FROM result_ip_measure WHERE is_active = 1 AND section_id = 2 GROUP BY result_id) m ON m.rid = q.result_id;

-- 2-1. Backup: exactly the rows the UPDATE will touch (same predicate as 1d), of results in BOTH the fresh set and
--      the reviewed list with identical row counts AND signature hash, and only if the 2-pre gate passed.
INSERT INTO bkp_iu26_actors_20261204
SELECT ra.*, @run_at
FROM result_actors ra
JOIN tmp_iu26_qual q ON q.result_id = ra.result_id
JOIN tmp_iu26_sig_t t ON t.result_id = q.result_id
JOIN bkp_iu26_reviewed_20261204 rv ON rv.result_id = q.result_id AND rv.a_n = q.a_n AND rv.o_n = q.o_n AND rv.m_n = q.m_n
     AND rv.sig_hash = SHA2(CONCAT(t.a_sigs, '#|#|#', t.o_sigs, '#|#|#', t.m_sigs), 256)
WHERE @gate_ok = 1 AND ra.is_active = 1 AND (ra.section_id IS NULL OR ra.section_id = 1);

INSERT INTO bkp_iu26_orgs_20261204
SELECT rbit.*, @run_at
FROM results_by_institution_type rbit
JOIN tmp_iu26_qual q ON q.result_id = rbit.results_id
JOIN tmp_iu26_sig_t t ON t.result_id = q.result_id
JOIN bkp_iu26_reviewed_20261204 rv ON rv.result_id = q.result_id AND rv.a_n = q.a_n AND rv.o_n = q.o_n AND rv.m_n = q.m_n
     AND rv.sig_hash = SHA2(CONCAT(t.a_sigs, '#|#|#', t.o_sigs, '#|#|#', t.m_sigs), 256)
WHERE @gate_ok = 1 AND rbit.is_active = 1 AND (rbit.section_id IS NULL OR rbit.section_id = 1)
  AND rbit.institution_roles_id = 5;                      -- ROLE 5 ONLY

INSERT INTO bkp_iu26_measures_20261204
SELECT rim.*, @run_at
FROM result_ip_measure rim
JOIN tmp_iu26_qual q ON q.result_id = rim.result_id
JOIN tmp_iu26_sig_t t ON t.result_id = q.result_id
JOIN bkp_iu26_reviewed_20261204 rv ON rv.result_id = q.result_id AND rv.a_n = q.a_n AND rv.o_n = q.o_n AND rv.m_n = q.m_n
     AND rv.sig_hash = SHA2(CONCAT(t.a_sigs, '#|#|#', t.o_sigs, '#|#|#', t.m_sigs), 256)
WHERE @gate_ok = 1 AND rim.is_active = 1 AND (rim.section_id IS NULL OR rim.section_id = 1);

-- 2-2. Soft delete: exactly the backed-up ids of THIS run. The legacy measures table is not touched (DD-11).
UPDATE result_actors ra
JOIN bkp_iu26_actors_20261204 b ON b.result_actors_id = ra.result_actors_id AND b.cleanup_run_at = @run_at
SET ra.is_active = 0
WHERE ra.is_active = 1;

UPDATE results_by_institution_type rbit
JOIN bkp_iu26_orgs_20261204 b ON b.id = rbit.id AND b.cleanup_run_at = @run_at
SET rbit.is_active = 0
WHERE rbit.is_active = 1 AND rbit.institution_roles_id = 5;

UPDATE result_ip_measure rim
JOIN bkp_iu26_measures_20261204 b ON b.result_ip_measure_id = rim.result_ip_measure_id AND b.cleanup_run_at = @run_at
SET rim.is_active = 0
WHERE rim.is_active = 1;

-- 2-3. RECOUNT (inside the transaction, before COMMIT). `expected` = the REVIEWED dry-run totals (@rev_*, from the
--      reviewed list). status must be OK on all three rows: backed_up = expected, deactivated = backed_up, still_active = 0.
--      Any MISMATCH -> ROLLBACK. (Only persistent tables appear here, so repeated references are fine.)
SELECT t.tbl, t.expected, t.backed_up, t.deactivated, t.still_active,
       IF(t.backed_up = t.expected AND t.deactivated = t.backed_up AND t.still_active = 0, 'OK', 'MISMATCH -> ROLLBACK') AS status
FROM (
  SELECT 'result_actors' AS tbl, @rev_actors AS expected,
         (SELECT COUNT(*) FROM bkp_iu26_actors_20261204 WHERE cleanup_run_at = @run_at) AS backed_up,
         (SELECT COUNT(*) FROM result_actors ra JOIN bkp_iu26_actors_20261204 b ON b.result_actors_id = ra.result_actors_id AND b.cleanup_run_at = @run_at WHERE ra.is_active = 0) AS deactivated,
         (SELECT COUNT(*) FROM result_actors ra JOIN bkp_iu26_actors_20261204 b ON b.result_actors_id = ra.result_actors_id AND b.cleanup_run_at = @run_at WHERE ra.is_active = 1) AS still_active
  UNION ALL
  SELECT 'results_by_institution_type', @rev_orgs,
         (SELECT COUNT(*) FROM bkp_iu26_orgs_20261204 WHERE cleanup_run_at = @run_at),
         (SELECT COUNT(*) FROM results_by_institution_type r JOIN bkp_iu26_orgs_20261204 b ON b.id = r.id AND b.cleanup_run_at = @run_at WHERE r.is_active = 0),
         (SELECT COUNT(*) FROM results_by_institution_type r JOIN bkp_iu26_orgs_20261204 b ON b.id = r.id AND b.cleanup_run_at = @run_at WHERE r.is_active = 1)
  UNION ALL
  SELECT 'result_ip_measure', @rev_measures,
         (SELECT COUNT(*) FROM bkp_iu26_measures_20261204 WHERE cleanup_run_at = @run_at),
         (SELECT COUNT(*) FROM result_ip_measure r JOIN bkp_iu26_measures_20261204 b ON b.result_ip_measure_id = r.result_ip_measure_id AND b.cleanup_run_at = @run_at WHERE r.is_active = 0),
         (SELECT COUNT(*) FROM result_ip_measure r JOIN bkp_iu26_measures_20261204 b ON b.result_ip_measure_id = r.result_ip_measure_id AND b.cleanup_run_at = @run_at WHERE r.is_active = 1)
) t;

-- 2-3b. HASH RE-CHECK from the backup rows themselves (belt and braces, inside the transaction, before COMMIT).
--       Rebuilds each reviewed result's signature from THIS run's backup rows (cleanup_run_at = @run_at) with the same
--       recipe as 1-B (same columns, same order, ORDER BY CAST(sig AS BINARY), '#|#' separator, IFNULL(...,'') for an empty
--       table) and compares its SHA2 with the reviewed sig_hash. mismatches AND missing must both be 0; anything else ->
--       ROLLBACK. This catches a value-only edit that slipped in anywhere before the lock (persistent tables only).
SELECT COUNT(*) AS reviewed_results,
       SUM(h.calc_hash IS NULL)               AS missing,
       SUM(h.calc_hash <> h.sig_hash)         AS mismatches,
       IF(SUM(h.calc_hash IS NULL) = 0 AND SUM(h.calc_hash <> h.sig_hash) = 0, 'OK', 'MISMATCH -> ROLLBACK') AS status
FROM (
  SELECT rv.result_id, rv.sig_hash,
         IF(a.sigs IS NULL AND o.sigs IS NULL AND m.sigs IS NULL, NULL,
            SHA2(CONCAT(IFNULL(a.sigs,''), '#|#|#', IFNULL(o.sigs,''), '#|#|#', IFNULL(m.sigs,'')), 256)) AS calc_hash
  FROM bkp_iu26_reviewed_20261204 rv
  LEFT JOIN (SELECT x.rid, GROUP_CONCAT(x.sig ORDER BY CAST(x.sig AS BINARY) SEPARATOR '#|#') sigs FROM (
               SELECT ra.result_id rid, CONCAT_WS(CHAR(31),
                 IFNULL(CAST(ra.women AS CHAR),'<NULL>'), IFNULL(CAST(ra.women_youth AS CHAR),'<NULL>'),
                 IFNULL(CAST(ra.men AS CHAR),'<NULL>'), IFNULL(CAST(ra.men_youth AS CHAR),'<NULL>'),
                 IFNULL(CAST(ra.other_actor_type AS CHAR),'<NULL>'), IFNULL(CAST(ra.sex_and_age_disaggregation AS CHAR),'<NULL>'),
                 IFNULL(CAST(ra.age_disaggregation_not_available AS CHAR),'<NULL>'), IFNULL(CAST(ra.youth_split_applied_by_system AS CHAR),'<NULL>'),
                 IFNULL(CAST(ra.how_many AS CHAR),'<NULL>'), IFNULL(CAST(ra.count_unit AS CHAR),'<NULL>'),
                 IFNULL(CAST(ra.use_nature AS CHAR),'<NULL>'), IFNULL(CAST(ra.has_women AS CHAR),'<NULL>'),
                 IFNULL(CAST(ra.has_women_youth AS CHAR),'<NULL>'), IFNULL(CAST(ra.has_men AS CHAR),'<NULL>'),
                 IFNULL(CAST(ra.has_men_youth AS CHAR),'<NULL>'), IFNULL(CAST(ra.addressing_demands AS CHAR),'<NULL>'),
                 IFNULL(CAST(ra.actor_type_id AS CHAR),'<NULL>')) sig
               FROM bkp_iu26_actors_20261204 ra WHERE ra.cleanup_run_at = @run_at) x GROUP BY x.rid) a ON a.rid = rv.result_id
  LEFT JOIN (SELECT x.rid, GROUP_CONCAT(x.sig ORDER BY CAST(x.sig AS BINARY) SEPARATOR '#|#') sigs FROM (
               SELECT rbit.results_id rid, CONCAT_WS(CHAR(31),
                 IFNULL(CAST(rbit.institution_types_id AS CHAR),'<NULL>'), IFNULL(CAST(rbit.how_many AS CHAR),'<NULL>'),
                 IFNULL(CAST(rbit.other_institution AS CHAR),'<NULL>'), IFNULL(CAST(rbit.graduate_students AS CHAR),'<NULL>'),
                 IFNULL(CAST(rbit.addressing_demands AS CHAR),'<NULL>')) sig
               FROM bkp_iu26_orgs_20261204 rbit WHERE rbit.cleanup_run_at = @run_at) x GROUP BY x.rid) o ON o.rid = rv.result_id
  LEFT JOIN (SELECT x.rid, GROUP_CONCAT(x.sig ORDER BY CAST(x.sig AS BINARY) SEPARATOR '#|#') sigs FROM (
               SELECT rim.result_id rid, CONCAT_WS(CHAR(31),
                 IFNULL(CAST(rim.unit_of_measure AS CHAR),'<NULL>'), IFNULL(CAST(rim.quantity AS CHAR),'<NULL>'),
                 IFNULL(CAST(rim.addressing_demands AS CHAR),'<NULL>')) sig
               FROM bkp_iu26_measures_20261204 rim WHERE rim.cleanup_run_at = @run_at) x GROUP BY x.rid) m ON m.rid = rv.result_id
) h;

-- 2-4. Untouched-data check (inside the transaction): section-2 rows and non-role-5 rows of the qualifying
--      results are still active. AFTER snapshot: MUST equal the BEFORE snapshot of 2-1c (same transaction, rows
--      locked); it may differ from the dry-run 1g, which was taken earlier. ONE reference to tmp_iu26_qual.
SELECT 'AFTER' AS snapshot, SUM(IFNULL(a.n,0)) AS actors_section2, SUM(IFNULL(o2.n,0)) AS orgs_section2,
       SUM(IFNULL(o5.n,0)) AS orgs_role_not5,  SUM(IFNULL(m.n,0))  AS measures_section2
FROM tmp_iu26_qual q
LEFT JOIN (SELECT result_id rid, COUNT(*) n FROM result_actors WHERE is_active = 1 AND section_id = 2 GROUP BY result_id) a ON a.rid = q.result_id
LEFT JOIN (SELECT results_id rid, COUNT(*) n FROM results_by_institution_type WHERE is_active = 1 AND section_id = 2 GROUP BY results_id) o2 ON o2.rid = q.result_id
LEFT JOIN (SELECT results_id rid, COUNT(*) n FROM results_by_institution_type WHERE is_active = 1 AND institution_roles_id <> 5 GROUP BY results_id) o5 ON o5.rid = q.result_id
LEFT JOIN (SELECT result_id rid, COUNT(*) n FROM result_ip_measure WHERE is_active = 1 AND section_id = 2 GROUP BY result_id) m ON m.rid = q.result_id;

-- ESPERADO: recuento OK x3 (267/396/82), hash 305/0/0 OK, BEFORE = AFTER (50/71/5/20)
-- Luego, a mano: COMMIT;   (o ROLLBACK; si algo no cuadra)

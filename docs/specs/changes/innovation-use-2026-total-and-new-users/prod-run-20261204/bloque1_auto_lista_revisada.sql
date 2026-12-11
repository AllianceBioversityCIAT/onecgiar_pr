-- BLOQUE 1 (modo AUTO). Solo tablas TEMPORARY + la lista revisada. No cambia datos.
SET @deploy_cutoff = '2026-11-27 20:40:00';
SET @phase_year    = 2026;
SET SESSION group_concat_max_len = 67108864;

DROP TEMPORARY TABLE IF EXISTS tmp_iu26_cand;
CREATE TEMPORARY TABLE tmp_iu26_cand (
  result_id INT NOT NULL PRIMARY KEY,
  prev_id   INT NOT NULL,
  source    VARCHAR(20) NULL,
  status_id INT NULL
);
INSERT INTO tmp_iu26_cand (result_id, prev_id, source, status_id)
SELECT r.id, MIN(pr.id), r.source, r.status_id
FROM result r
JOIN version v  ON v.id = r.version_id AND v.is_active = 1
JOIN version pv ON pv.id = v.previous_phase AND pv.is_active = 1
JOIN result pr  ON pr.result_code = r.result_code AND pr.version_id = pv.id AND pr.is_active = 1
WHERE r.result_type_id = 2
  AND r.is_active = 1
  AND r.status_id = 1
  AND v.phase_year = @phase_year
  AND r.created_date <= @deploy_cutoff
GROUP BY r.id, r.source, r.status_id
HAVING COUNT(*) = 1;

DROP TEMPORARY TABLE IF EXISTS tmp_iu26_sig_t;
DROP TEMPORARY TABLE IF EXISTS tmp_iu26_sig_p;
CREATE TEMPORARY TABLE tmp_iu26_sig_t (
  result_id INT NOT NULL PRIMARY KEY,
  a_n INT NOT NULL, o_n INT NOT NULL, m_n INT NOT NULL,
  a_sigs LONGTEXT NOT NULL, o_sigs LONGTEXT NOT NULL, m_sigs LONGTEXT NOT NULL
);
CREATE TEMPORARY TABLE tmp_iu26_sig_p LIKE tmp_iu26_sig_t;

INSERT INTO tmp_iu26_sig_t
SELECT c.result_id,
       IFNULL(a.n,0), IFNULL(o.n,0), IFNULL(m.n,0),
       IFNULL(a.sigs,''), IFNULL(o.sigs,''), IFNULL(m.sigs,'')
FROM tmp_iu26_cand c
LEFT JOIN (
  SELECT x.rid, COUNT(*) n, GROUP_CONCAT(x.sig ORDER BY CAST(x.sig AS BINARY) SEPARATOR '#|#') sigs
  FROM (
    SELECT ra.result_id rid,
           CONCAT_WS(CHAR(31),
             IFNULL(CAST(ra.women AS CHAR),'<NULL>'), IFNULL(CAST(ra.women_youth AS CHAR),'<NULL>'),
             IFNULL(CAST(ra.men AS CHAR),'<NULL>'), IFNULL(CAST(ra.men_youth AS CHAR),'<NULL>'),
             IFNULL(CAST(ra.other_actor_type AS CHAR),'<NULL>'),
             IFNULL(CAST(ra.sex_and_age_disaggregation AS CHAR),'<NULL>'),
             IFNULL(CAST(ra.age_disaggregation_not_available AS CHAR),'<NULL>'),
             IFNULL(CAST(ra.youth_split_applied_by_system AS CHAR),'<NULL>'),
             IFNULL(CAST(ra.how_many AS CHAR),'<NULL>'), IFNULL(CAST(ra.count_unit AS CHAR),'<NULL>'),
             IFNULL(CAST(ra.use_nature AS CHAR),'<NULL>'),
             IFNULL(CAST(ra.has_women AS CHAR),'<NULL>'), IFNULL(CAST(ra.has_women_youth AS CHAR),'<NULL>'),
             IFNULL(CAST(ra.has_men AS CHAR),'<NULL>'), IFNULL(CAST(ra.has_men_youth AS CHAR),'<NULL>'),
             IFNULL(CAST(ra.addressing_demands AS CHAR),'<NULL>'), IFNULL(CAST(ra.actor_type_id AS CHAR),'<NULL>')
           ) sig
    FROM result_actors ra
    WHERE ra.is_active = 1 AND (ra.section_id IS NULL OR ra.section_id = 1)
  ) x GROUP BY x.rid
) a ON a.rid = c.result_id
LEFT JOIN (
  SELECT x.rid, COUNT(*) n, GROUP_CONCAT(x.sig ORDER BY CAST(x.sig AS BINARY) SEPARATOR '#|#') sigs
  FROM (
    SELECT rbit.results_id rid,
           CONCAT_WS(CHAR(31),
             IFNULL(CAST(rbit.institution_types_id AS CHAR),'<NULL>'), IFNULL(CAST(rbit.how_many AS CHAR),'<NULL>'),
             IFNULL(CAST(rbit.other_institution AS CHAR),'<NULL>'), IFNULL(CAST(rbit.graduate_students AS CHAR),'<NULL>'),
             IFNULL(CAST(rbit.addressing_demands AS CHAR),'<NULL>')
           ) sig
    FROM results_by_institution_type rbit
    WHERE rbit.is_active = 1 AND (rbit.section_id IS NULL OR rbit.section_id = 1)
      AND rbit.institution_roles_id = 5               -- ROLE 5 ONLY (A-4). Mutation target for case (c).
  ) x GROUP BY x.rid
) o ON o.rid = c.result_id
LEFT JOIN (
  SELECT x.rid, COUNT(*) n, GROUP_CONCAT(x.sig ORDER BY CAST(x.sig AS BINARY) SEPARATOR '#|#') sigs
  FROM (
    SELECT rim.result_id rid,
           CONCAT_WS(CHAR(31),
             IFNULL(CAST(rim.unit_of_measure AS CHAR),'<NULL>'), IFNULL(CAST(rim.quantity AS CHAR),'<NULL>'),
             IFNULL(CAST(rim.addressing_demands AS CHAR),'<NULL>')
           ) sig
    FROM result_ip_measure rim
    WHERE rim.is_active = 1 AND (rim.section_id IS NULL OR rim.section_id = 1)
  ) x GROUP BY x.rid
) m ON m.rid = c.result_id;

INSERT INTO tmp_iu26_sig_p
SELECT c.result_id,                                     -- keyed by the TARGET id, rows read from the PREVIOUS result
       IFNULL(a.n,0), IFNULL(o.n,0), IFNULL(m.n,0),
       IFNULL(a.sigs,''), IFNULL(o.sigs,''), IFNULL(m.sigs,'')
FROM tmp_iu26_cand c
LEFT JOIN (
  SELECT x.rid, COUNT(*) n, GROUP_CONCAT(x.sig ORDER BY CAST(x.sig AS BINARY) SEPARATOR '#|#') sigs
  FROM (
    SELECT ra.result_id rid,
           CONCAT_WS(CHAR(31),
             IFNULL(CAST(ra.women AS CHAR),'<NULL>'), IFNULL(CAST(ra.women_youth AS CHAR),'<NULL>'),
             IFNULL(CAST(ra.men AS CHAR),'<NULL>'), IFNULL(CAST(ra.men_youth AS CHAR),'<NULL>'),
             IFNULL(CAST(ra.other_actor_type AS CHAR),'<NULL>'),
             IFNULL(CAST(ra.sex_and_age_disaggregation AS CHAR),'<NULL>'),
             IFNULL(CAST(ra.age_disaggregation_not_available AS CHAR),'<NULL>'),
             IFNULL(CAST(ra.youth_split_applied_by_system AS CHAR),'<NULL>'),
             IFNULL(CAST(ra.how_many AS CHAR),'<NULL>'), IFNULL(CAST(ra.count_unit AS CHAR),'<NULL>'),
             IFNULL(CAST(ra.use_nature AS CHAR),'<NULL>'),
             IFNULL(CAST(ra.has_women AS CHAR),'<NULL>'), IFNULL(CAST(ra.has_women_youth AS CHAR),'<NULL>'),
             IFNULL(CAST(ra.has_men AS CHAR),'<NULL>'), IFNULL(CAST(ra.has_men_youth AS CHAR),'<NULL>'),
             IFNULL(CAST(ra.addressing_demands AS CHAR),'<NULL>'), IFNULL(CAST(ra.actor_type_id AS CHAR),'<NULL>')
           ) sig
    FROM result_actors ra
    WHERE ra.is_active = 1 AND (ra.section_id IS NULL OR ra.section_id = 1)
  ) x GROUP BY x.rid
) a ON a.rid = c.prev_id
LEFT JOIN (
  SELECT x.rid, COUNT(*) n, GROUP_CONCAT(x.sig ORDER BY CAST(x.sig AS BINARY) SEPARATOR '#|#') sigs
  FROM (
    SELECT rbit.results_id rid,
           CONCAT_WS(CHAR(31),
             IFNULL(CAST(rbit.institution_types_id AS CHAR),'<NULL>'), IFNULL(CAST(rbit.how_many AS CHAR),'<NULL>'),
             IFNULL(CAST(rbit.other_institution AS CHAR),'<NULL>'), IFNULL(CAST(rbit.graduate_students AS CHAR),'<NULL>'),
             IFNULL(CAST(rbit.addressing_demands AS CHAR),'<NULL>')
           ) sig
    FROM results_by_institution_type rbit
    WHERE rbit.is_active = 1 AND (rbit.section_id IS NULL OR rbit.section_id = 1)
      AND rbit.institution_roles_id = 5               -- ROLE 5 ONLY (A-4). Same clause as the target side.
  ) x GROUP BY x.rid
) o ON o.rid = c.prev_id
LEFT JOIN (
  SELECT x.rid, COUNT(*) n, GROUP_CONCAT(x.sig ORDER BY CAST(x.sig AS BINARY) SEPARATOR '#|#') sigs
  FROM (
    SELECT rim.result_id rid,
           CONCAT_WS(CHAR(31),
             IFNULL(CAST(rim.unit_of_measure AS CHAR),'<NULL>'), IFNULL(CAST(rim.quantity AS CHAR),'<NULL>'),
             IFNULL(CAST(rim.addressing_demands AS CHAR),'<NULL>')
           ) sig
    FROM result_ip_measure rim
    WHERE rim.is_active = 1 AND (rim.section_id IS NULL OR rim.section_id = 1)
  ) x GROUP BY x.rid
) m ON m.rid = c.prev_id;

-- 1-C. Qualifying results: EACH of the three tables equal (empty = empty counts as equal); a result whose
--      three tables are all empty is skipped.
DROP TEMPORARY TABLE IF EXISTS tmp_iu26_qual;
CREATE TEMPORARY TABLE tmp_iu26_qual (
  result_id INT NOT NULL PRIMARY KEY,
  prev_id INT NOT NULL, source VARCHAR(20) NULL, status_id INT NULL,
  a_n INT NOT NULL, o_n INT NOT NULL, m_n INT NOT NULL
);
INSERT INTO tmp_iu26_qual
SELECT c.result_id, c.prev_id, c.source, c.status_id, t.a_n, t.o_n, t.m_n
FROM tmp_iu26_cand c
JOIN tmp_iu26_sig_t t ON t.result_id = c.result_id
JOIN tmp_iu26_sig_p p ON p.result_id = c.result_id
WHERE t.a_n = p.a_n AND CAST(t.a_sigs AS BINARY) = CAST(p.a_sigs AS BINARY)
  AND t.o_n = p.o_n AND CAST(t.o_sigs AS BINARY) = CAST(p.o_sigs AS BINARY)
  AND t.m_n = p.m_n AND CAST(t.m_sigs AS BINARY) = CAST(p.m_sigs AS BINARY)
  AND (t.a_n + t.o_n + t.m_n) > 0;

-- 1-F. Lista revisada (persistente: solo IDs + hash)
CREATE TABLE bkp_iu26_reviewed_20261204 (
  result_id INT NOT NULL PRIMARY KEY,
  prev_id INT NOT NULL,
  source VARCHAR(20) NULL,
  a_n INT NOT NULL, o_n INT NOT NULL, m_n INT NOT NULL,
  sig_hash CHAR(64) NOT NULL,
  phase_year INT NOT NULL,
  deploy_cutoff VARCHAR(19) NOT NULL,
  reviewed_saved_at DATETIME NOT NULL
);

INSERT INTO bkp_iu26_reviewed_20261204
SELECT q.result_id, q.prev_id, q.source, q.a_n, q.o_n, q.m_n,
       SHA2(CONCAT(t.a_sigs, '#|#|#', t.o_sigs, '#|#|#', t.m_sigs), 256),
       @phase_year, @deploy_cutoff, NOW()
FROM tmp_iu26_qual q
JOIN tmp_iu26_sig_t t ON t.result_id = q.result_id;

-- ESPERADO: 305 / 267 / 396 / 82 / 2026-11-27 20:40:00
SELECT COUNT(*) AS total, SUM(a_n) AS actores, SUM(o_n) AS orgs, SUM(m_n) AS medidas, MIN(deploy_cutoff) AS cutoff
FROM bkp_iu26_reviewed_20261204;

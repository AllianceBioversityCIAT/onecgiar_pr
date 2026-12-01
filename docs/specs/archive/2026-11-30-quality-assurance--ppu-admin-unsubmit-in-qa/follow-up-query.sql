-- =============================================================================
-- follow-up-query.sql  (spec quality-assurance/ppu-admin-unsubmit-in-qa, PAU-R-5, DD-10)
--
-- READ-ONLY. A single SELECT. Safe to run on TEST and on PRODUCTION.
-- It contains no INSERT / UPDATE / DELETE / DDL and changes nothing.
--
-- PURPOSE
--   The QA admin chases a PPU who unsubmitted a result while it was In QA and
--   has not submitted it again. The query lists exactly those results.
--
-- HOW TO READ IT
--   One row per result that is, right now:
--     - In QA                 (result.in_qa = 1)
--     - in an open version    (version.status = 1)
--     - back in Editing       (result.status_id = 1)
--     - active                (result.is_active = 1)
--   and whose most recent submission row is an unsubmit (submission.status_id = 1).
--   Columns of the row:
--     result_id, result_code, title ........ the result
--     phase_name, phase_year ............... the version (phase) it lives in
--     unsubmitted_by_user_id / _name / _email  the user who unsubmitted it (the PPU,
--                                           or the admin who unsubmitted on their behalf)
--     unsubmitted_at ....................... date of that unsubmit (submission.created_date)
--     justification ........................ the comment given when unsubmitting
--   Rows are ordered by unsubmitted_at ascending: the oldest unsubmit (longest
--   waiting) comes first.
--
--   A result that was unsubmitted and then SUBMITTED AGAIN is NOT listed: the
--   resubmit sets result.status_id = 3 (Submitted), and the status_id = 1 filter
--   drops it (its latest submission row would also be status_id = 3).
--   Do not change the filter to status_id = 3: that selects the resubmitted
--   results, and the unsubmitted ones disappear.
--
-- SOURCES (TypeORM entities)
--   result      onecgiar-pr-server/src/api/results/entities/result.entity.ts
--   version     onecgiar-pr-server/src/api/versioning/entities/version.entity.ts
--   submission  onecgiar-pr-server/src/api/results/submissions/entities/submission.entity.ts
--   users       onecgiar-pr-server/src/auth/modules/user/entities/user.entity.ts
-- =============================================================================

SELECT
    r.id                                         AS result_id,
    r.result_code                                AS result_code,
    r.title                                      AS title,
    v.phase_name                                 AS phase_name,
    v.phase_year                                 AS phase_year,
    u.id                                         AS unsubmitted_by_user_id,
    CONCAT_WS(' ', u.first_name, u.last_name)    AS unsubmitted_by_name,
    u.email                                      AS unsubmitted_by_email,
    s.created_date                               AS unsubmitted_at,
    s.comment                                    AS justification
FROM `result` r
JOIN `version` v
    ON v.id = r.version_id
   AND v.status = 1                              -- open version
JOIN `submission` s
    ON s.results_id = r.id
   AND s.is_active = 1
   AND s.status_id = 1                           -- the unsubmit row (Editing)
   AND s.id = (                                  -- ...and it is the LATEST submission row of the result
        SELECT MAX(s2.id)
        FROM `submission` s2
        WHERE s2.results_id = r.id
          AND s2.is_active = 1
   )
JOIN `users` u
    ON u.id = s.user_id
WHERE r.in_qa = 1                                -- In QA
  AND r.status_id = 1                            -- back in Editing (a resubmitted result is 3: not listed)
  AND r.is_active = 1
ORDER BY s.created_date ASC, r.id ASC;

# NEX-T-1 step 1 — how to run the P-15 / P-16 diff on TEST

Goal: show whether the draft rule in `p15_p16_draft_export.sql` reproduces, per `notification_id`, the sender / receiver / `sender_type` / `lead_center` / `bilateral_projects` of the manual `Notifications_20260103` query, for **Reporting 2026 only and all its ids**.

## 1. Run

1. Open `p15_p16_draft_export.sql` in a MySQL 8 client connected to TEST (read-only user is enough; the file only does `SET @var` and `SELECT`). Keep ONE session for steps 0a to 1.
2. Run **[0a]**. Expect exactly one row (`Reporting 2026`, year 2026). More than one row or none: stop and tell the Leader, do not guess an id.
3. Run **[0b]** and **[0c]**. Write down `version_id` and `active_requests_in_phase` (paste both in the reply).
4. Run **[1]**. Export the grid as CSV (`draft_export_2026.csv`). One row per `notification_id`; row count must equal `active_requests_in_phase`.
5. Run the **manual query** for the same phase so it returns the same scope (`phase = 'Reporting 2026'`, all ids). Export it too (or use `Notifications_20260103_SS.xlsx`, filtering `phase = 'Reporting 2026'`).

## 2. Compare (columns)

Join on `notification_id`. Compare these manual columns against the draft:

| Manual column | Draft column | Tests |
|---|---|---|
| `sender_type` | `sender_type` | P-15 |
| `sender` | `sender` | P-15 (Center acronym when `Center`, program code when `Program`) |
| `sender_program_code` | `sender_program_code` | P-15 (draft is NULL when `sender_type = Center`; if the manual shows the requester program there, note it, do not count it as a mismatch of the rule yet) |
| `receiver_program_code` | `receiver_program_code` | P-15 / P-11 |
| `lead_center` | `lead_center` | N-2 (one row per result) |
| `bilateral_projects` | `proj_short_name`, `proj_external_project_id`, `proj_external_code` | P-16: which of the three equals the manual value |

Normalise before comparing `bilateral_projects`: remove spaces, treat `,` as `;`. Order may differ if the manual query orders by something else; compare as sets when the lists have 2+ projects.

Also report: ids only in the manual set, ids only in the draft set. Rows created or resolved after the manual file's date can legitimately appear only in the draft; they are not rule mismatches, but list their count.

## 3. Optional: diff inside SQL (one session)

a. In `p15_p16_draft_export.sql` [1], uncomment `CREATE TEMPORARY TABLE tmp_nex_draft` (the `WITH ... SELECT` that follows is valid after `CREATE TABLE`). Run it.

b. Load the manual rows (phase Reporting 2026 only) into a temp table. In Excel, add a helper column with this formula (the column letters follow the NEX-R-3 header order, A = notification_id, F = sender_type, G = sender, H = sender_program_code, J = lead_center, S = receiver_program_code, U = bilateral_projects; that order is an assumption about the file, check the real headers and adjust), copy the 938-or-fewer lines and paste them after the `INSERT` line:

```
="("&A2&",'"&SUBSTITUTE(F2,"'","''")&"','"&SUBSTITUTE(G2,"'","''")&"','"&SUBSTITUTE(H2,"'","''")&"','"&SUBSTITUTE(S2,"'","''")&"','"&SUBSTITUTE(J2,"'","''")&"','"&SUBSTITUTE(U2,"'","''")&"'),"
```

```sql
CREATE TEMPORARY TABLE tmp_nex_manual (
  notification_id       INT PRIMARY KEY,
  sender_type           VARCHAR(30)  NULL,
  sender                VARCHAR(255) NULL,
  sender_program_code   VARCHAR(50)  NULL,
  receiver_program_code VARCHAR(50)  NULL,
  lead_center           VARCHAR(100) NULL,
  bilateral_projects    TEXT         NULL
) DEFAULT CHARSET = utf8mb4 COLLATE utf8mb4_general_ci;

INSERT INTO tmp_nex_manual
  (notification_id, sender_type, sender, sender_program_code, receiver_program_code, lead_center, bilateral_projects)
VALUES
  -- paste the generated tuples here (each ends with a comma; the placeholder row below closes the statement)
  (0,'','','','','','');
DELETE FROM tmp_nex_manual WHERE notification_id = 0;
```

(Empty strings: if the manual cell is blank, the tuple above stores `''`. The queries below treat `''` as NULL.)

c. Id coverage:

```sql
SELECT
  (SELECT COUNT(*) FROM tmp_nex_manual)                                              AS manual_ids,
  (SELECT COUNT(*) FROM tmp_nex_draft)                                               AS draft_ids,
  (SELECT COUNT(*) FROM tmp_nex_manual m LEFT JOIN tmp_nex_draft d USING (notification_id) WHERE d.notification_id IS NULL) AS only_in_manual,
  (SELECT COUNT(*) FROM tmp_nex_draft d LEFT JOIN tmp_nex_manual m USING (notification_id) WHERE m.notification_id IS NULL) AS only_in_draft;
```

d. Mismatch counts (ids present in both). If MySQL raises error 1267 (illegal mix of collations) add `COLLATE utf8mb4_general_ci` to the draft side of each comparison.

```sql
SELECT
  COUNT(*)                                                                                   AS compared_ids,
  SUM(NOT (NULLIF(m.sender_type,'')           <=> d.sender_type))                            AS mismatch_sender_type,
  SUM(NOT (NULLIF(m.sender,'')                <=> d.sender))                                 AS mismatch_sender,
  SUM(NOT (NULLIF(m.sender_program_code,'')   <=> d.sender_program_code))                    AS mismatch_sender_program_code,
  SUM(NOT (NULLIF(m.receiver_program_code,'') <=> d.receiver_program_code))                  AS mismatch_receiver,
  SUM(NOT (NULLIF(m.lead_center,'')           <=> d.lead_center))                            AS mismatch_lead_center,
  SUM(NOT (COALESCE(NULLIF(REPLACE(REPLACE(m.bilateral_projects,' ',''),',',';'),''),'') = COALESCE(REPLACE(d.proj_short_name,' ',''),'')))          AS mismatch_proj_short_name,
  SUM(NOT (COALESCE(NULLIF(REPLACE(REPLACE(m.bilateral_projects,' ',''),',',';'),''),'') = COALESCE(REPLACE(d.proj_external_project_id,' ',''),''))) AS mismatch_proj_external_project_id,
  SUM(NOT (COALESCE(NULLIF(REPLACE(REPLACE(m.bilateral_projects,' ',''),',',';'),''),'') = COALESCE(REPLACE(d.proj_external_code,' ',''),'')))       AS mismatch_proj_external_code
FROM tmp_nex_manual m
JOIN tmp_nex_draft d USING (notification_id);
```

e. Where do the sender/receiver mismatches concentrate (systematic or isolated):

```sql
SELECT d.notification_type, d.is_map_to_toc, d.fallback_other_side_null, d.fallback_other_equals_receiver,
       COUNT(*) AS rows_compared,
       SUM(NOT (NULLIF(m.sender_type,'')<=>d.sender_type AND NULLIF(m.sender,'')<=>d.sender
                AND NULLIF(m.receiver_program_code,'')<=>d.receiver_program_code)) AS rows_mismatched
FROM tmp_nex_manual m JOIN tmp_nex_draft d USING (notification_id)
GROUP BY d.notification_type, d.is_map_to_toc, d.fallback_other_side_null, d.fallback_other_equals_receiver
ORDER BY rows_mismatched DESC;
```

f. First 100 mismatching rows, both sides side by side:

```sql
SELECT d.notification_id, d.notification_type, d.is_map_to_toc,
       d.owner_initiative_code, d.shared_initiative_code, d.requester_initiative_code, d.approving_initiative_code,
       m.sender_type AS m_sender_type, d.sender_type AS d_sender_type,
       m.sender AS m_sender, d.sender AS d_sender,
       m.receiver_program_code AS m_receiver, d.receiver_program_code AS d_receiver,
       m.lead_center AS m_lead_center, d.lead_center AS d_lead_center, d.lead_center_candidates
FROM tmp_nex_manual m JOIN tmp_nex_draft d USING (notification_id)
WHERE NOT (NULLIF(m.sender_type,'')<=>d.sender_type AND NULLIF(m.sender,'')<=>d.sender
           AND NULLIF(m.receiver_program_code,'')<=>d.receiver_program_code)
ORDER BY d.notification_id
LIMIT 100;
```

Without the temp-table path, do the same join in Excel (VLOOKUP / Power Query on `notification_id`) and report the same four numbers: ids only in manual, ids only in draft, mismatches per column, and the grouping of step e.

## 4. Reading the result (per the task disqualifier)

| Outcome | Meaning |
|---|---|
| **P-15 confirmed** | `only_in_manual = 0` (or every one explained), and `mismatch_sender_type`, `mismatch_sender`, `mismatch_receiver` are 0 or isolated rows, each with a stated cause in step f (isolated is a judgment: a handful of ids, with no group in step e where most rows mismatch) |
| **P-15 refuted, Pivot** | Mismatches beyond isolated rows, or one group in step e where a whole class of rows (e.g. every `primary`, or every `is_map_to_toc = 1` row) disagrees. Stop, do not patch the mapper to fit, ask Santiago |
| **P-16 confirmed** | Exactly one of the three `mismatch_proj_*` is 0 or isolated while the other two are large; name that column |
| **P-16 refuted, Pivot** | All three `mismatch_proj_*` columns are large (the code matches none of `short_name`, `external_project_id`, `external_code`). Optional probe [2] on one code shows if it lives in another column (for example a column outside the three candidates) |
| **Inconclusive** | The version in [0a] is not Reporting 2026, [0a] returned more than one row, the draft row count differs from `active_requests_in_phase`, the manual export covers fewer than all ids of that phase, or the manual file was produced with a different filter or on a very different date than the rows now in TEST. Report it as inconclusive, not as a pass |

Paste back: `version_id`, `active_requests_in_phase`, step c numbers, step d row, step e table, and up to 20 rows of step f. No credentials, hosts or tokens in the paste.

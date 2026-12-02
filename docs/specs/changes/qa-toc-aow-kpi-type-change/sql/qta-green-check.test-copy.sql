SELECT r.id, r.result_code, r.version_id, r.title,
       validation_contributor_partner_P25(r.id) AS verde
FROM `result` r
WHERE r.id IN (11648, 12039, 11384);
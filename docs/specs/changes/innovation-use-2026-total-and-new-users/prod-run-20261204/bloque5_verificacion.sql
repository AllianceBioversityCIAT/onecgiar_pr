SELECT COUNT(*) AS still_active_actors   FROM result_actors ra JOIN bkp_iu26_actors_20261204 b ON b.result_actors_id = ra.result_actors_id WHERE ra.is_active = 1;           -- expect 0
SELECT COUNT(*) AS still_active_orgs     FROM results_by_institution_type r JOIN bkp_iu26_orgs_20261204 b ON b.id = r.id WHERE r.is_active = 1;                              -- expect 0
SELECT COUNT(*) AS still_active_measures FROM result_ip_measure r JOIN bkp_iu26_measures_20261204 b ON b.result_ip_measure_id = r.result_ip_measure_id WHERE r.is_active = 1; -- expect 0
SELECT (SELECT COUNT(*) FROM bkp_iu26_actors_20261204) a, (SELECT COUNT(*) FROM bkp_iu26_orgs_20261204) o, (SELECT COUNT(*) FROM bkp_iu26_measures_20261204) m;               -- = the 1d counts

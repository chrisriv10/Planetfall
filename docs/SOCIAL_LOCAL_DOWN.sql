-- Discard local pilot social data only. Account and progression tables are independent.
BEGIN;
DROP TABLE pf_social_report, pf_social_edge, pf_social;
COMMIT;

-- Local development only. Apply separately after account schema setup.
BEGIN;
CREATE TABLE pf_social (
 profile_key text PRIMARY KEY REFERENCES planetfall_account_links(profile_key),
 code text NOT NULL UNIQUE CHECK (code ~ '^[A-F0-9]{10}$'),
 presence boolean NOT NULL DEFAULT false,
 direct boolean NOT NULL DEFAULT false,
 chat boolean NOT NULL DEFAULT false
);
CREATE TABLE pf_social_edge (
 actor text NOT NULL REFERENCES pf_social(code),
 target text NOT NULL REFERENCES pf_social(code),
 kind text NOT NULL CHECK (kind IN ('request','friend','block','mute')),
 PRIMARY KEY(actor,target,kind),CHECK(actor<>target)
);
CREATE INDEX pf_social_inbound ON pf_social_edge(target,kind);
CREATE TABLE pf_social_report (
 id uuid PRIMARY KEY, reporter text NOT NULL REFERENCES pf_social(code),
 sender text NOT NULL REFERENCES pf_social(code), content text NOT NULL CHECK(length(content) BETWEEN 1 AND 160),
 submitted timestamptz NOT NULL DEFAULT now()
);
COMMIT;

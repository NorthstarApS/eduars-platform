DROP TABLE IF EXISTS normal_page_docs;
ALTER TABLE group_sets DROP COLUMN IF EXISTS settings;
ALTER TABLE group_sets DROP COLUMN IF EXISTS rules;
DELETE FROM schema_migrations WHERE id = '003_group_pages.sql';

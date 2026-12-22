-- AlterTable
ALTER TABLE "categories" ADD COLUMN "starter_key" VARCHAR(30);

-- Backfill: a category still named exactly as one of the starters (in either
-- language) is taken for that starter, so its name follows the user's language
-- from now on. Keep in step with the starter list in shared-utils constants.ts.
UPDATE "categories" AS c
SET "starter_key" = s.key
FROM (VALUES
  ('housing', 'EXPENSE', 'Housing', 'Moradia'),
  ('food', 'EXPENSE', 'Food', 'Alimentação'),
  ('transport', 'EXPENSE', 'Transport', 'Transporte'),
  ('entertainment', 'EXPENSE', 'Entertainment', 'Lazer'),
  ('health', 'EXPENSE', 'Health', 'Saúde'),
  ('education', 'EXPENSE', 'Education', 'Educação'),
  ('shopping', 'EXPENSE', 'Shopping', 'Compras'),
  ('other-expense', 'EXPENSE', 'Other', 'Outros'),
  ('salary', 'RECEIVABLE', 'Salary', 'Salário'),
  ('freelance', 'RECEIVABLE', 'Freelance', 'Freelance'),
  ('bonus', 'RECEIVABLE', 'Bonus', 'Bônus'),
  ('investment-income', 'RECEIVABLE', 'Investment Income', 'Rendimentos'),
  ('other-income', 'RECEIVABLE', 'Other', 'Outros')
) AS s (key, type, name_en, name_pt)
WHERE c."type"::text = s.type
  AND c."name" IN (s.name_en, s.name_pt);

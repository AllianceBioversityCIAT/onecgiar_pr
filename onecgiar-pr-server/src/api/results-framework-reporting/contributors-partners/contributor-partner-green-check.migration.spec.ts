// @akili-spec changes/qa-toc-aow-kpi-type-change (QTA-T-2)
import * as fs from 'fs';
import * as path from 'path';
import { CONTRIBUTOR_PARTNER_WITH_IMPACT } from '../../../migrations/1792000000000-IRS-ImpactResultsFoundation';
import { CONTRIBUTOR_PARTNER_WITH_GATE } from '../../../migrations/1792100000000-TKG-TocKpiOptionalGreenCheck';

/**
 * QTA-T-2 regression spec (QTA-R-2: S-2.1, S-2.1b, S-2.2, S-2.3, S-2.5; QTA-DD-4).
 *
 * Jest ignores src/migrations, so the spec lives here. It finds the NEWEST migration that
 * (re)defines `validation_contributor_partner_P25` (by file text, no static import of it), runs its
 * up()/down() against a recording queryRunner, and asserts on the SQL text.
 *
 * Disqualifier: these are text assertions. They do NOT prove MySQL accepts the body nor how real
 * rows evaluate (S-2.1b etc. need the manual SQL check on a local DB).
 */
const MIGRATIONS_DIR = path.join(__dirname, '../../../migrations');
const FUNCTION_NAME = 'validation_contributor_partner_P25';
const GATE_MARKER = 'QTA-GATE';
const QTA_FILE_RE = /^\d+-QTA-TocKpiRequiredAgain\.ts$/;

const migrationFiles = (): string[] =>
  fs.readdirSync(MIGRATIONS_DIR).filter((f) => /^\d+-.*\.ts$/.test(f));

const timestampOf = (f: string): number => Number(f.split('-')[0]);

function newestFunctionMigration(): string {
  const re = new RegExp(`CREATE FUNCTION \\\\?\`${FUNCTION_NAME}\\\\?\``);
  const files = migrationFiles()
    .filter((f) =>
      re.test(fs.readFileSync(path.join(MIGRATIONS_DIR, f), 'utf8')),
    )
    .sort((a, b) => timestampOf(a) - timestampOf(b));
  expect(files.length).toBeGreaterThan(0);
  return files[files.length - 1];
}

async function run(direction: 'up' | 'down'): Promise<string[]> {
  const file = newestFunctionMigration();
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const mod = require(path.join(MIGRATIONS_DIR, file));
  const Ctor = Object.values(mod).find(
    (v) => typeof v === 'function',
  ) as new () => any;
  const calls: string[] = [];
  const queryRunner = {
    query: jest.fn(async (sql: string) => {
      calls.push(sql);
      return [];
    }),
  } as any;
  await new Ctor()[direction](queryRunner);
  return calls;
}

const createBody = (calls: string[]): string => {
  const hit = calls.find((s) =>
    s.includes(`CREATE FUNCTION \`${FUNCTION_NAME}\``),
  );
  expect(hit).toBeDefined();
  return hit as string;
};

const norm = (s: string) => s.replace(/\s+/g, ' ').trim();

describe('validation_contributor_partner_P25 newest migration (QTA-T-2)', () => {
  it('(a) up() has the QTA-GATE NULL line before the planned_result = FALSE branch', async () => {
    const body = createBody(await run('up'));
    const gateLine = body
      .split('\n')
      .find((l) =>
        /IF planned_result IS NULL AND COALESCE\(phase_year, ?0\) >= 2026 THEN RETURN FALSE; END IF;/.test(
          l,
        ),
      );
    expect(gateLine).toBeDefined();
    expect(gateLine).toContain(GATE_MARKER);
    const gate = body.search(
      /IF planned_result IS NULL AND COALESCE\(phase_year, ?0\) >= 2026 THEN RETURN FALSE; END IF;/,
    );
    const falseBranch = body.search(/IF planned_result = FALSE THEN/);
    expect(gate).toBeGreaterThan(-1);
    expect(falseBranch).toBeGreaterThan(gate);
    // The IRS branch stays a plain IF: the gate is a separate statement, not an ELSEIF chain.
    expect(body).not.toMatch(/ELSEIF planned_result = FALSE THEN/);
  });

  it('(b) outside the QTA-GATE lines the body equals CONTRIBUTOR_PARTNER_WITH_IMPACT', async () => {
    const body = createBody(await run('up'));
    const withoutGate = body
      .split('\n')
      .filter((l) => !l.includes(GATE_MARKER))
      .join('\n');
    expect(norm(withoutGate)).toBe(norm(CONTRIBUTOR_PARTNER_WITH_IMPACT));
  });

  it('(c) down() issues the TKG body', async () => {
    const calls = await run('down');
    expect(
      calls.some((s) => norm(s) === norm(CONTRIBUTOR_PARTNER_WITH_GATE)),
    ).toBe(true);
  });

  it('(d) the newest function migration is the QTA file, and its timestamp is the largest in src/migrations', () => {
    const newest = newestFunctionMigration();
    expect(newest).toMatch(QTA_FILE_RE);
    const largest = Math.max(...migrationFiles().map(timestampOf));
    expect(timestampOf(newest)).toBe(largest);
  });

  it('(e) phase year is read from version.phase_year via result.version_id with the bound resultId', async () => {
    const body = createBody(await run('up'));
    expect(norm(body)).toMatch(
      /SELECT v\.phase_year INTO phase_year FROM `result` r INNER JOIN version v ON v\.id = r\.version_id WHERE r\.id = resultId/,
    );
    expect(body).not.toMatch(/r\.id = \d+/);
  });
});

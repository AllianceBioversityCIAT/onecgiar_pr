import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * `AWL-T-1` — bilateral/ai-web-link-sources (ITSM-1831), design §3.1 / §3.2, `AWL-R-8`, `AWL-R-9`.
 *
 * Adds two nullable columns:
 *  - `bilateral_ai_jobs.web_links`            JSON NULL          -> `[{ url, key, kind }]` per job;
 *  - `bilateral_ai_draft_evidence.source_url` VARCHAR(2048) NULL -> original address of a WEB_LINK row.
 * `NULL` for every old row and for jobs/rows without links. No backfill.
 *
 * The four futures (repo rule 25):
 *   - Applied without the new code: two inert NULL columns; nothing reads or writes them.
 *   - Code without it: reading/writing the columns would fail — the previous code does not.
 *   - Applied twice: each column is added only if absent.
 *   - Reverted: `down` drops each column only if present. Only link metadata is lost.
 */
export class AWLBilateralAiWebLinks1794100000000 implements MigrationInterface {
  name = 'AWLBilateralAiWebLinks1794100000000';

  private static readonly COLUMNS = [
    {
      table: 'bilateral_ai_jobs',
      column: 'web_links',
      definition: 'json NULL',
    },
    {
      table: 'bilateral_ai_draft_evidence',
      column: 'source_url',
      definition: 'varchar(2048) NULL',
    },
  ] as const;

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const {
      table,
      column,
      definition,
    } of AWLBilateralAiWebLinks1794100000000.COLUMNS) {
      if (!(await this.columnExists(queryRunner, table, column))) {
        await queryRunner.query(
          `ALTER TABLE \`${table}\` ADD \`${column}\` ${definition}`,
        );
      }
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const { table, column } of [
      ...AWLBilateralAiWebLinks1794100000000.COLUMNS,
    ].reverse()) {
      if (await this.columnExists(queryRunner, table, column)) {
        await queryRunner.query(
          `ALTER TABLE \`${table}\` DROP COLUMN \`${column}\``,
        );
      }
    }
  }

  private async columnExists(
    queryRunner: QueryRunner,
    table: string,
    column: string,
  ): Promise<boolean> {
    const rows: unknown[] = await queryRunner.query(
      `SELECT 1 FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
      [table, column],
    );
    return rows.length > 0;
  }
}

import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * `STN-T-2` — notifications/stale-tag-notifications (ITSM-1529), design §3 / `STN-DD-1`.
 *
 * Adds two nullable `int` columns to `notifications`, each indexed:
 *  - `results_center_id`   -> the `results_center` link row a RESULT_CENTER_TAGGED row is about;
 *  - `result_by_project_id` -> the `results_by_projects` link row a RESULT_BILATERAL_PROJECT_TAGGED
 *    row is about.
 * `NULL` means "unbound" (every other type, and tagged rows written before this change): visible,
 * exactly as today.
 *
 * Deliberately NO foreign key (STN-DD-1, JD-1): `results_center` has a hard-delete path, and with
 * `ON DELETE SET NULL` a deleted link would make its rows visible again, with `CASCADE` it would
 * delete them. The read-time visibility predicate requires the link row to exist and be active, so
 * a dangling id hides the row and keeps it stored. It also avoids an FK type mismatch on the legacy
 * `results_center.id` table.
 *
 * Index names equal the `@Index` names on the `Notification` entity (STN-P-26), so
 * `migration:check` reports no pending diff.
 *
 * The four futures (repo rule 25):
 *   - Applied without the new code: two inert NULL columns; nothing reads or writes them.
 *   - Code without it: writing or filtering on the columns would fail — the previous code does not.
 *   - Applied twice: each column and index is created only if absent.
 *   - Reverted: `down` drops each index, then each column, only if present. Only the link is lost,
 *     never a notification.
 */
export class STNNotificationTaggedLinkColumns1793900000000
  implements MigrationInterface
{
  name = 'STNNotificationTaggedLinkColumns1793900000000';

  private static readonly TABLE = 'notifications';
  private static readonly LINKS = [
    {
      column: 'results_center_id',
      index: 'IDX_notifications_results_center',
    },
    {
      column: 'result_by_project_id',
      index: 'IDX_notifications_result_by_project',
    },
  ] as const;

  public async up(queryRunner: QueryRunner): Promise<void> {
    const t = STNNotificationTaggedLinkColumns1793900000000;

    for (const { column, index } of t.LINKS) {
      if (!(await this.columnExists(queryRunner, column))) {
        await queryRunner.query(
          `ALTER TABLE \`${t.TABLE}\` ADD \`${column}\` int NULL`,
        );
      }
      if (!(await this.indexExists(queryRunner, index))) {
        await queryRunner.query(
          `CREATE INDEX \`${index}\` ON \`${t.TABLE}\` (\`${column}\`)`,
        );
      }
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const t = STNNotificationTaggedLinkColumns1793900000000;

    for (const { column, index } of [...t.LINKS].reverse()) {
      if (await this.indexExists(queryRunner, index)) {
        await queryRunner.query(`DROP INDEX \`${index}\` ON \`${t.TABLE}\``);
      }
      if (await this.columnExists(queryRunner, column)) {
        await queryRunner.query(
          `ALTER TABLE \`${t.TABLE}\` DROP COLUMN \`${column}\``,
        );
      }
    }
  }

  private async columnExists(
    queryRunner: QueryRunner,
    column: string,
  ): Promise<boolean> {
    const rows: unknown[] = await queryRunner.query(
      `SELECT 1 FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
      [STNNotificationTaggedLinkColumns1793900000000.TABLE, column],
    );
    return rows.length > 0;
  }

  private async indexExists(
    queryRunner: QueryRunner,
    index: string,
  ): Promise<boolean> {
    const rows: unknown[] = await queryRunner.query(
      `SELECT 1 FROM information_schema.STATISTICS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?`,
      [STNNotificationTaggedLinkColumns1793900000000.TABLE, index],
    );
    return rows.length > 0;
  }
}

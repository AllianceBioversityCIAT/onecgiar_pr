import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { NotificationLevel } from './notification_level.entity';
import { NotificationType } from './notification_type.entity';
import { User } from '../../../auth/modules/user/entities/user.entity';
import { Result } from '../../results/entities/result.entity';
import { ResultReviewHistory } from '../../results/result-review-history/entities/result-review-history.entity';

@Entity('notifications')
@Index('IDX_notifications_target_read_created', [
  'target_user',
  'read',
  'created_date',
  'notification_id',
])
export class Notification {
  @PrimaryGeneratedColumn({
    type: 'bigint',
    name: 'notification_id',
  })
  notification_id: number;

  @Column({
    type: 'int',
    name: 'notification_level',
  })
  notification_level: number;

  @ManyToOne(() => NotificationLevel, (nl) => nl.notifications_level_id)
  @JoinColumn({ name: 'notification_level' })
  obj_notification_level: NotificationLevel;

  @Column({
    type: 'int',
    name: 'notification_type',
    nullable: true,
  })
  notification_type: number;

  @ManyToOne(() => NotificationType, (nt) => nt.notifications_type_id)
  @JoinColumn({ name: 'notification_type' })
  obj_notification_type: NotificationType;

  @Column({
    type: 'int',
    name: 'target_user',
    nullable: true,
  })
  target_user: number;

  @ManyToOne(() => User, (u) => u.obj_target_user_notification)
  @JoinColumn({ name: 'target_user' })
  obj_target_user: User;

  @Column({
    type: 'int',
    name: 'emitter_user',
    nullable: true,
  })
  emitter_user: number;

  @ManyToOne(() => User, (u) => u.obj_emitter_user_notification)
  @JoinColumn({ name: 'emitter_user' })
  obj_emitter_user: User;

  @Column({
    type: 'bigint',
    name: 'result_id',
    nullable: true,
  })
  result_id: number;

  @ManyToOne(() => Result, (r) => r.obj_result_notification)
  @JoinColumn({ name: 'result_id' })
  obj_result: Result;

  @Column({
    type: 'bigint',
    name: 'review_history_id',
    nullable: true,
  })
  review_history_id: number | null;

  @ManyToOne(() => ResultReviewHistory, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({
    name: 'review_history_id',
    foreignKeyConstraintName: 'FK_notifications_review_history',
  })
  obj_review_history: ResultReviewHistory;

  /**
   * ITSM-1529 / STN-DD-1 — the `results_center` link row a RESULT_CENTER_TAGGED row is about.
   * A plain column on purpose: no relation and no FK constraint, so a hard-deleted link hides the
   * row (the visibility predicate requires the link row to exist) instead of nulling or deleting it.
   * Index name equals migration 1793900000000's (STN-P-26).
   */
  @Index('IDX_notifications_results_center')
  @Column({
    type: 'int',
    name: 'results_center_id',
    nullable: true,
  })
  results_center_id: number | null;

  /** Same, for the `results_by_projects` row of a RESULT_BILATERAL_PROJECT_TAGGED row. */
  @Index('IDX_notifications_result_by_project')
  @Column({
    type: 'int',
    name: 'result_by_project_id',
    nullable: true,
  })
  result_by_project_id: number | null;

  @Column({
    type: 'text',
    name: 'text',
    nullable: true,
  })
  text: string;

  @Column({
    type: 'boolean',
    name: 'read',
    default: false,
  })
  read: boolean;

  @CreateDateColumn({
    type: 'timestamp',
    name: 'created_date',
  })
  created_date: Date;

  @Column({
    type: 'timestamp',
    name: 'read_date',
    nullable: true,
  })
  read_date: Date;
}

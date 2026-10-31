import { Model } from '@nozbe/watermelondb';
import { field, date, readonly } from '@nozbe/watermelondb/decorators';

export default class Task extends Model {
  static table = 'tasks';

  @field('organization_id') organizationId!: string;
  @field('farm_id') farmId?: string;
  @field('flock_id') flockId?: string;
  @field('target_type') targetType!: string;
  @field('task_type') taskType!: string;
  @field('title') title!: string;
  @field('instructions') instructions?: string;
  @field('priority') priority!: string;
  @field('status') status!: string;
  @field('due_date') dueDate?: string;
  @field('completed_at') completedAt?: string;
  @field('blocked_reason') blockedReason?: string;
  @field('assigned_to_id') assignedToId?: string;
  @field('is_recurring') isRecurring!: boolean;
  @field('recurrence_interval_days') recurrenceIntervalDays?: number;
  @field('last_completed_at') lastCompletedAt?: string;
  @field('completed_by_id') completedById?: string;
  @field('completed_by_name') completedByName?: string;
  @field('completion_notes') completionNotes?: string;

  @readonly @date('created_at') createdAt!: Date;
  @readonly @date('updated_at') updatedAt!: Date;
}

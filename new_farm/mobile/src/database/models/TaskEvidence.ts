import { Model } from '@nozbe/watermelondb';
import { field, date, readonly } from '@nozbe/watermelondb/decorators';

export default class TaskEvidence extends Model {
  static table = 'task_evidence';

  @field('task_id') taskId!: string;
  @field('photo_url') photoUrl!: string;
  @field('notes') notes?: string;

  @readonly @date('created_at') createdAt!: Date;
  @readonly @date('updated_at') updatedAt!: Date;
}

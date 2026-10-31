import { Model } from '@nozbe/watermelondb';
import { field, date, readonly } from '@nozbe/watermelondb/decorators';

export default class DailyFeedLog extends Model {
  static table = 'daily_feed_logs';

  @field('organization_id') organizationId!: string;
  @field('farm_id') farmId!: string;
  @field('flock_id') flockId!: string;
  @field('log_date') logDate!: string;
  @field('feed_name') feedName!: string;
  @field('bags_used') bagsUsed!: number;
  @field('kg_used') kgUsed!: number;
  @field('notes') notes?: string;

  @readonly @date('created_at') createdAt!: Date;
  @readonly @date('updated_at') updatedAt!: Date;
}

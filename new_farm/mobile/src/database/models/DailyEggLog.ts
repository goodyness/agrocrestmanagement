import { Model } from '@nozbe/watermelondb';
import { field, date, readonly } from '@nozbe/watermelondb/decorators';

export default class DailyEggLog extends Model {
  static table = 'daily_egg_logs';

  @field('organization_id') organizationId!: string;
  @field('farm_id') farmId!: string;
  @field('flock_id') flockId!: string;
  @field('log_date') logDate!: string;
  @field('good_eggs') goodEggs!: number;
  @field('cracked_eggs') crackedEggs!: number;
  @field('broken_eggs') brokenEggs!: number;
  @field('total_eggs') totalEggs!: number;
  @field('crates_count') cratesCount!: number;
  @field('single_eggs_count') singleEggsCount!: number;
  @field('author_id') authorId?: string;
  @field('crack_reason') crackReason?: string;
  @field('notes') notes?: string;

  @readonly @date('created_at') createdAt!: Date;
  @readonly @date('updated_at') updatedAt!: Date;
}

import { Model } from '@nozbe/watermelondb';
import { field, date, readonly } from '@nozbe/watermelondb/decorators';

export default class MortalityLog extends Model {
  static table = 'mortality_logs';

  @field('organization_id') organizationId!: string;
  @field('farm_id') farmId!: string;
  @field('flock_id') flockId!: string;
  @field('log_date') logDate!: string;
  @field('count') count!: number;
  @field('known_reason') knownReason!: string;
  @field('author_id') authorId?: string;
  @field('photo_url') photoUrl?: string;
  @field('notes') notes?: string;

  @readonly @date('created_at') createdAt!: Date;
  @readonly @date('updated_at') updatedAt!: Date;
}

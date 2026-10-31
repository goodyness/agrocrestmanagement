import { Model } from '@nozbe/watermelondb';
import { field, date, readonly } from '@nozbe/watermelondb/decorators';

export default class Flock extends Model {
  static table = 'flocks';

  @field('organization_id') organizationId!: string;
  @field('farm_id') farmId!: string;
  @field('house_id') houseId?: string;
  @field('batch_name') batchName!: string;
  @field('flock_type') flockType!: string;
  @field('breed') breed?: string;
  @field('start_date') startDate!: string;
  @field('initial_count') initialCount!: number;
  @field('current_count') currentCount!: number;
  @field('status') status!: string;

  @readonly @date('created_at') createdAt!: Date;
  @readonly @date('updated_at') updatedAt!: Date;
}

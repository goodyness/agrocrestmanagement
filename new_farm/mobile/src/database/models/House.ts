import { Model } from '@nozbe/watermelondb';
import { field, date, readonly } from '@nozbe/watermelondb/decorators';

export default class House extends Model {
  static table = 'houses';

  @field('organization_id') organizationId!: string;
  @field('farm_id') farmId!: string;
  @field('name') name!: string;
  @field('capacity') capacity!: number;

  @readonly @date('created_at') createdAt!: Date;
  @readonly @date('updated_at') updatedAt!: Date;
}

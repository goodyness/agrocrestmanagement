import { Model } from '@nozbe/watermelondb';
import { field, date, readonly } from '@nozbe/watermelondb/decorators';

export default class Farm extends Model {
  static table = 'farms';

  @field('organization_id') organizationId!: string;
  @field('name') name!: string;
  @field('location') location?: string;
  @field('timezone') timezone!: string;
  @field('is_active') isActive!: boolean;

  @readonly @date('created_at') createdAt!: Date;
  @readonly @date('updated_at') updatedAt!: Date;
}

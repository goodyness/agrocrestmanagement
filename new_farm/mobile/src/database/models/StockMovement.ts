import { Model } from '@nozbe/watermelondb';
import { field, date, readonly } from '@nozbe/watermelondb/decorators';

export default class StockMovement extends Model {
  static table = 'stock_movements';

  @field('organization_id') organizationId!: string;
  @field('farm_id') farmId!: string;
  @field('item_id') itemId!: string;
  @field('flock_id') flockId?: string;
  @field('movement_type') movementType!: string;
  @field('quantity') quantity!: number;
  @field('unit_cost') unitCost!: number;
  @field('total_cost') totalCost!: number;

  @readonly @date('created_at') createdAt!: Date;
  @readonly @date('updated_at') updatedAt!: Date;
}

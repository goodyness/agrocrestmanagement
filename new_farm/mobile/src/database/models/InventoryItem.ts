import { Model } from '@nozbe/watermelondb';
import { field, date, readonly } from '@nozbe/watermelondb/decorators';

export default class InventoryItem extends Model {
  static table = 'inventory_items';

  @field('organization_id') organizationId!: string;
  @field('farm_id') farmId!: string;
  @field('name') name!: string;
  @field('category') category!: string;
  @field('unit_of_measure') unitOfMeasure!: string;
  @field('current_stock') currentStock!: number;
  @field('minimum_threshold') minimumThreshold!: number;
  @field('unit_cost') unitCost!: number;

  @readonly @date('created_at') createdAt!: Date;
  @readonly @date('updated_at') updatedAt!: Date;
}

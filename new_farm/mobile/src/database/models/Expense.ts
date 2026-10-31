import { Model } from '@nozbe/watermelondb';
import { field, date, readonly } from '@nozbe/watermelondb/decorators';

export default class Expense extends Model {
  static table = 'expenses';

  @field('organization_id') organizationId!: string;
  @field('farm_id') farmId!: string;
  @field('flock_id') flockId?: string;
  @field('expense_date') expenseDate!: string;
  @field('category') category!: string;
  @field('amount') amount!: number;
  @field('description') description!: string;
  @field('payment_method') paymentMethod!: string;
  @field('receipt_no') receiptNo?: string;
  @field('price_per_unit') pricePerUnit?: number;
  @field('quantity_units') quantityUnits?: number;
  @field('unit') unit?: string;
  @field('feed_brand') feedBrand?: string;
  @field('author_id') authorId?: string;

  @readonly @date('created_at') createdAt!: Date;
  @readonly @date('updated_at') updatedAt!: Date;
}

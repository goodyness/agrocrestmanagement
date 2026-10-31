import { Model } from '@nozbe/watermelondb';
import { field, date, readonly } from '@nozbe/watermelondb/decorators';

export default class EnvironmentLog extends Model {
  static table = 'environment_logs';

  @field('organization_id') organizationId!: string;
  @field('farm_id') farmId!: string;
  @field('house_id') houseId!: string;
  @field('temperature_celsius') temperatureCelsius!: number;
  @field('humidity_pct') humidityPct?: number;
  @field('is_manual') isManual!: boolean;
  @field('notes') notes?: string;

  @readonly @date('created_at') createdAt!: Date;
  @readonly @date('updated_at') updatedAt!: Date;
}

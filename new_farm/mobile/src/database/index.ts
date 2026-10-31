import { Database } from '@nozbe/watermelondb';
import { createDatabaseAdapter } from './adapter';
import Farm from './models/Farm';
import House from './models/House';
import Flock from './models/Flock';
import DailyEggLog from './models/DailyEggLog';
import DailyFeedLog from './models/DailyFeedLog';
import MortalityLog from './models/MortalityLog';
import EnvironmentLog from './models/EnvironmentLog';
import Task from './models/Task';
import TaskEvidence from './models/TaskEvidence';
import InventoryItem from './models/InventoryItem';
import StockMovement from './models/StockMovement';
import Expense from './models/Expense';

export const database = new Database({
  adapter: createDatabaseAdapter(),
  modelClasses: [
    Farm,
    House,
    Flock,
    DailyEggLog,
    DailyFeedLog,
    MortalityLog,
    EnvironmentLog,
    Task,
    TaskEvidence,
    InventoryItem,
    StockMovement,
    Expense,
  ],
});

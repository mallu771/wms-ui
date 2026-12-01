export type Role = 'admin' | 'auditor' | 'technician';

export interface User {
  id: number;
  username: string;
  role: Role;
  is_active: boolean;
  created_at: string;
}

export interface Pallet {
  id: number;
  pallet_number: string;
  barcode: string;
  item_name: string;
  quantity: number;
  location: string;
  loaded_at: string;
  loaded_by: string;
  unloaded_at: string | null;
  unloaded_by: string | null;
}

export interface WarehouseLocation {
  code: string;
  column: string;
  row: number;
  is_transfer: boolean;
  pallet: Pallet | null;
}

export interface Summary {
  capacity: number;
  occupied: number;
  free: number;
}

export interface Warehouse {
  locations: WarehouseLocation[];
  summary: Summary;
  server_time: string;
}

export interface Shuttle {
  identifier: string;
  status: 'idle' | 'charging' | 'maintenance' | 'offline';
  battery_percent: number;
  updated_at: string;
}

export interface HistoryDay {
  date: string;
  occupied: number;
  free: number;
  is_partial: boolean;
}

export interface Movement {
  id: string;
  type: 'load' | 'unload';
  at: string;
  by: string;
  pallet_number: string;
  item_name: string;
  location: string;
}

export interface Dashboard {
  current: Summary & { total_units: number };
  history: HistoryDay[];
  time_zone: string;
  pallets: Pallet[];
  recent_movements: Movement[];
  server_time: string;
}

export interface NewPallet {
  pallet_number: string;
  barcode: string;
  item_name: string;
  quantity: number;
  location: string;
}

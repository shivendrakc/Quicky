import { Upload, ListChecks, Settings, ClipboardList, Truck, TrendingUp, Users, Trophy, Target, type LucideIcon } from 'lucide-react';

export type NavItem = { to: string; label: string; title: string; icon: LucideIcon };

export type AppModule = {
  name: string;
  description: string;
  icon: LucideIcon;
  home: string;
  items: NavItem[];
};

export const quickShipModule: AppModule = {
  name: 'QuickShip',
  description: 'Compare stock files and review quick ship actions.',
  icon: Truck,
  home: '/dashboard',
  items: [
    { to: '/dashboard/upload', label: 'Upload Stock File', title: 'Stock File Upload', icon: Upload },
    { to: '/dashboard/review', label: 'Review Actions', title: 'Review Actions', icon: ListChecks },
    { to: '/dashboard/settings', label: 'Rule Settings', title: 'Rule Settings', icon: Settings },
  ],
};

export const salesModule: AppModule = {
  name: 'Sales Tracker',
  description: 'Log sales and keep track of orders.',
  icon: TrendingUp,
  home: '/sales',
  items: [
    { to: '/sales/orders', label: 'Sales Orders', title: 'Sales Orders', icon: ClipboardList },
    { to: '/sales/consultants', label: 'Consultants', title: 'Consultants', icon: Users },
    { to: '/sales/store', label: 'Store Achievement', title: 'Store Achievement', icon: Trophy },
    { to: '/sales/targets', label: 'Targets & Commission', title: 'Targets & Commission', icon: Target },
  ],
};

export const modules: AppModule[] = [quickShipModule, salesModule];

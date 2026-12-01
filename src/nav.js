// Admin navigation: one place that defines every menu section, used by the sidebar, the mobile menu and the Ctrl+K search.
import {
  LayoutDashboard,
  CalendarDays,
  ListChecks,
  Bell,
  PawPrint,
  Rabbit,
  Beef,
  Heart,
  HeartPulse,
  Stethoscope,
  Syringe,
  Scale,
  History,
  Milk,
  Warehouse,
  Wheat,
  ShoppingCart,
  ShoppingBag,
  Receipt,
  Truck,
  PiggyBank,
  Users,
  Banknote,
  Wallet,
  Package,
  MessageSquare,
  Newspaper,
  Lightbulb,
  Image,
  Send,
  Settings,
  Database,
  FileBarChart,
  UserCheck,
  Palette as PaletteIcon,
} from "lucide-react";
import { mod } from "../shared/modules";

export const MOD_ICON = {
  animals: PawPrint,
  goats: Rabbit,
  cattle: Beef,
  breeding: Heart,
  health: Stethoscope,
  vaccination: Syringe,
  weights: Scale,
  events: History,
  milk: Milk,
  feedInv: Warehouse,
  feedCons: Wheat,
  sales: ShoppingCart,
  purchases: ShoppingBag,
  expenses: Receipt,
  suppliers: Truck,
  investments: PiggyBank,
  members: Users,
  daily: Banknote,
  orders: Package,
  inquiries: MessageSquare,
  content: Newspaper,
  tasks: ListChecks,
};
const M = (k) => ({ to: "/admin/m/" + k, label: mod(k).label, icon: MOD_ICON[k], k });

// remote = the hosted team portal (edits are sent for approval), otherwise the local admin
const ALL = (remote) => [
  {
    title: "Overview",
    color: "#2f7de1",
    items: [
      { to: "/admin", end: true, label: "Dashboard", icon: LayoutDashboard },
      { to: "/admin/calendar", label: "Farm Calendar", icon: CalendarDays },
      M("tasks"),
      { to: "/admin/notifications", label: "Notifications", icon: Bell, badge: "n" },
    ],
  },
  {
    title: "Livestock",
    color: "#1f9d63",
    items: [
      M("animals"),
      M("goats"),
      M("cattle"),
      M("breeding"),
      { to: "/admin/planner", label: "Breeding Planner", icon: HeartPulse },
      M("health"),
      M("vaccination"),
      M("weights"),
      { to: "/admin/history", label: "History & Reports", icon: History },
      M("events"),
    ],
  },
  { title: "Production", color: "#e08a00", items: [M("milk"), M("feedInv"), M("feedCons")] },
  {
    title: "Finance",
    color: "#7c5cd6",
    items: [
      M("sales"),
      M("purchases"),
      M("expenses"),
      M("suppliers"),
      M("investments"),
      M("members"),
      M("daily"),
      { to: "/admin/finance", label: "Financial Reports", icon: Wallet },
    ],
  },
  { title: "Customers", color: "#d9488f", items: [M("orders"), M("inquiries")] },
  {
    title: "Website",
    color: "#0f9b8e",
    items: [
      M("content"),
      { to: "/admin/advices", label: "Advices", icon: Lightbulb },
      ...(remote ? [{ to: "/admin/site", label: "Images & announcements", icon: Image }] : []),
    ],
  },
  {
    title: "System",
    color: "#65676b",
    items: remote
      ? [
          { to: "/admin/review", label: "Review & send", icon: Send, badge: "d" },
          { to: "/admin/theme", label: "Theme & Colours", icon: PaletteIcon, need: "super" },
          { to: "/admin/activity", label: "Login / Logout Report", icon: UserCheck, need: "super" },
          { to: "/admin/data", label: "Data & Backup", icon: Database, need: "super" },
        ]
      : [
          { to: "/admin/settings", label: "Settings & Images", icon: Settings, need: "super" },
          { to: "/admin/theme", label: "Theme & Colours", icon: PaletteIcon, need: "super" },
          { to: "/admin/activity", label: "Login / Logout Report", icon: UserCheck, need: "super" },
          { to: "/admin/data", label: "Data & Backup", icon: Database, need: "super" },
        ],
  },
];

// "+" quick-add menu
export const QUICK = [
  ["goats", "Goat"],
  ["cattle", "Cattle"],
  ["breeding", "Breeding / mating"],
  ["health", "Health record"],
  ["vaccination", "Vaccination"],
  ["weights", "Weight"],
  ["milk", "Milk record"],
  ["sales", "Sale"],
  ["daily", "Money used (daily)"],
  ["tasks", "Task"],
].map(([k, label]) => ({ k, label, icon: MOD_ICON[k], to: `/admin/m/${k}?new=1` }));
export { FileBarChart };

// menu for one role: pages marked need:"super" are hidden from Admin and User accounts
export const navFor = (remote, role = "super") =>
  ALL(remote).map((s) => ({ ...s, items: s.items.filter((x) => !x.need || x.need === role) })).filter((s) => s.items.length);

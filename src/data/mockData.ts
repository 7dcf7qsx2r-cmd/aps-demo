export interface WorkOrder {
  id: string;
  product: string;
  model: string;
  qty: number;
  priority: "high" | "medium" | "low";
  dueDate: string;
  status: "pending" | "in_progress" | "completed";
  line: string;
  process: string;
  uph: number;
  scheduledStart: string;
  scheduledEnd: string;
  progress: number;
}

export interface GanttTask {
  id: string;
  orderId: string;
  process: string;
  line: string;
  start: number; // hour offset from day start
  duration: number; // hours
  status: "completed" | "in_progress" | "pending";
  color: string;
}

export const LINES = ["1线-T", "1线-B", "2线", "3线", "4线", "5线", "6线", "7线", "8线"];

export const WORK_ORDERS: WorkOrder[] = [
  { id: "WO-2401", product: "LED驱动板A", model: "DRV-210W", qty: 2400, priority: "high", dueDate: "2026-05-21", status: "in_progress", line: "1线-T", process: "SMT", uph: 180, scheduledStart: "2026-05-19 08:00", scheduledEnd: "2026-05-19 21:20", progress: 45 },
  { id: "WO-2402", product: "LED驱动板A", model: "DRV-210W", qty: 1800, priority: "high", dueDate: "2026-05-21", status: "pending", line: "1线-B", process: "SMT", uph: 160, scheduledStart: "2026-05-19 11:00", scheduledEnd: "2026-05-19 22:15", progress: 0 },
  { id: "WO-2403", product: "电源模块B", model: "PSU-370W", qty: 3200, priority: "high", dueDate: "2026-05-22", status: "in_progress", line: "3线", process: "SMT", uph: 125, scheduledStart: "2026-05-19 08:00", scheduledEnd: "2026-05-20 09:36", progress: 30 },
  { id: "WO-2404", product: "控制板C", model: "CTL-100W", qty: 5000, priority: "medium", dueDate: "2026-05-23", status: "pending", line: "4线", process: "SMT", uph: 200, scheduledStart: "2026-05-20 08:00", scheduledEnd: "2026-05-21 09:00", progress: 0 },
  { id: "WO-2405", product: "逆变器板D", model: "INV-300W", qty: 1200, priority: "medium", dueDate: "2026-05-22", status: "in_progress", line: "5线", process: "MI", uph: 95, scheduledStart: "2026-05-19 08:00", scheduledEnd: "2026-05-19 20:38", progress: 60 },
  { id: "WO-2406", product: "传感器板E", model: "SNS-50W", qty: 800, priority: "low", dueDate: "2026-05-24", status: "pending", line: "6线", process: "SMT", uph: 220, scheduledStart: "2026-05-21 08:00", scheduledEnd: "2026-05-21 11:38", progress: 0 },
  { id: "WO-2407", product: "通信模块F", model: "COM-80W", qty: 2000, priority: "medium", dueDate: "2026-05-23", status: "in_progress", line: "7线", process: "测试", uph: 60, scheduledStart: "2026-05-19 08:00", scheduledEnd: "2026-05-20 17:20", progress: 25 },
  { id: "WO-2408", product: "显示驱动G", model: "DSP-150W", qty: 600, priority: "low", dueDate: "2026-05-25", status: "pending", line: "8线", process: "SMT", uph: 150, scheduledStart: "2026-05-22 08:00", scheduledEnd: "2026-05-22 12:00", progress: 0 },
  { id: "WO-2409", product: "LED驱动板A", model: "DRV-210W", qty: 1500, priority: "high", dueDate: "2026-05-20", status: "in_progress", line: "2线", process: "MI", uph: 80, scheduledStart: "2026-05-19 08:00", scheduledEnd: "2026-05-19 22:45", progress: 55 },
  { id: "WO-2410", product: "电源模块B", model: "PSU-370W", qty: 900, priority: "medium", dueDate: "2026-05-22", status: "pending", line: "4线", process: "测试", uph: 45, scheduledStart: "2026-05-21 14:00", scheduledEnd: "2026-05-22 10:00", progress: 0 },
];

export const GANTT_TASKS: GanttTask[] = [
  { id: "G1", orderId: "WO-2401", process: "SMT-T面", line: "1线-T", start: 0, duration: 13.3, status: "in_progress", color: "#2563EB" },
  { id: "G2", orderId: "WO-2402", process: "SMT-B面", line: "1线-B", start: 3, duration: 11.25, status: "pending", color: "#60A5FA" },
  { id: "G3", orderId: "WO-2403", process: "SMT", line: "3线", start: 0, duration: 25.6, status: "in_progress", color: "#2563EB" },
  { id: "G4", orderId: "WO-2404", process: "SMT", line: "4线", start: 24, duration: 25, status: "pending", color: "#94A3B8" },
  { id: "G5", orderId: "WO-2405", process: "MI", line: "5线", start: 0, duration: 12.6, status: "in_progress", color: "#059669" },
  { id: "G6", orderId: "WO-2406", process: "SMT", line: "6线", start: 72, duration: 3.6, status: "pending", color: "#94A3B8" },
  { id: "G7", orderId: "WO-2407", process: "测试", line: "7线", start: 0, duration: 33.3, status: "in_progress", color: "#D97706" },
  { id: "G8", orderId: "WO-2408", process: "SMT", line: "8线", start: 96, duration: 4, status: "pending", color: "#94A3B8" },
  { id: "G9", orderId: "WO-2409", process: "MI", line: "2线", start: 0, duration: 18.75, status: "in_progress", color: "#059669" },
  { id: "G10", orderId: "WO-2410", process: "测试", line: "4线", start: 78, duration: 20, status: "pending", color: "#D97706" },
];

export const SCHEDULE_DATES = ["05-19", "05-20", "05-21", "05-22", "05-23", "05-24", "05-25"];

export interface Contact {
  id: string;
  name: string;
  relationship: string;
  phone: string;
  email: string;
  notifyOnFall: boolean;
}

export interface MonitoringLog {
  id: string;
  timestamp: Date;
  status: 'SAFE' | 'FALL_DETECTED' | 'UNCERTAIN';
  details: string;
  imageUrl?: string;
  confidence: number;
}

export enum AppView {
  DASHBOARD = 'DASHBOARD',
  CONTACTS = 'CONTACTS',
  HISTORY = 'HISTORY',
  SETTINGS = 'SETTINGS'
}

export interface AnalysisResult {
  isFall: boolean;
  confidence: number;
  description: string;
}

export interface AppSettings {
  pushNotifications: boolean;
  soundAlerts: boolean;
  smsAlerts: boolean;
  emailAlerts: boolean;
  countdownDuration: number;
}

// 在 MonitoringLog 接口下方添加
export interface YoloDetectResult {
  fall_detected: boolean;
  confidence: number;
  boxes: {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    cls: number;
    conf: number;
  }[];
}
import React, { useState, useEffect } from 'react';
import { CameraMonitor } from './components/CameraMonitor';
import { Contacts } from './components/Contacts';
import { EmergencyModal } from './components/EmergencyModal';
import { AppView, Contact, MonitoringLog, AppSettings } from './types';
import { generateSafetyReport } from './services/geminiService';

const INITIAL_CONTACTS: Contact[] = [
  { id: '1', name: 'Dr. Sarah Smith', relationship: 'Daughter', phone: '555-0123', email: 'sarah@example.com', notifyOnFall: true },
  { id: '2', name: 'Emergency Services', relationship: 'Help', phone: '911', email: '', notifyOnFall: true },
];

const Toggle = ({ label, description, checked, onChange }: { label: string, description: string, checked: boolean, onChange: (val: boolean) => void }) => (
  <div className="flex items-center justify-between py-5 border-b border-gray-100 last:border-0 hover:bg-gray-50/50 transition-colors px-2 -mx-2 rounded-lg">
    <div className="pr-8">
      <h4 className="text-base font-bold text-slate-800">{label}</h4>
      <p className="text-sm text-slate-500 mt-1 leading-relaxed">{description}</p>
    </div>
    <button 
      onClick={() => onChange(!checked)}
      className={`flex-shrink-0 relative inline-flex h-7 w-12 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-medical-500 focus:ring-offset-2 cursor-pointer ${checked ? 'bg-medical-600' : 'bg-gray-200'}`}
    >
      <span className={`inline-block h-5 w-5 transform rounded-full bg-white transition shadow-sm ${checked ? 'translate-x-6' : 'translate-x-1'}`} />
    </button>
  </div>
);

export default function App() {
  const [view, setView] = useState<AppView>(AppView.DASHBOARD);
  const [isMonitoring, setIsMonitoring] = useState(false);
  const [logs, setLogs] = useState<MonitoringLog[]>([]);
  const [contacts, setContacts] = useState<Contact[]>(INITIAL_CONTACTS);
  
  // 用于侧边栏显示的实时状态 (SAFE / FALL_DETECTED)
  const [currentStatus, setCurrentStatus] = useState<'SAFE' | 'FALL_DETECTED' | 'IDLE'>('IDLE');

  // Settings State
  const [settings, setSettings] = useState<AppSettings>({
    pushNotifications: true,
    soundAlerts: true,
    smsAlerts: true,
    emailAlerts: false,
    countdownDuration: 10
  });

  // Emergency State
  const [emergencyModalOpen, setEmergencyModalOpen] = useState(false);
  const [currentFallDetails, setCurrentFallDetails] = useState<{image?: string, desc: string}>({ desc: '' });
  const [safetySummary, setSafetySummary] = useState<string>("Analyzing recent activity...");

  // Handler for when AI detects a fall
  const handleFallDetected = (log: MonitoringLog) => {
    // Prevent duplicate triggers
    if (!emergencyModalOpen) {
      // 1. 【核心修改】立即停止监控，防止重复发出 Help 指令
      setIsMonitoring(false);
      
      setCurrentFallDetails({ image: log.imageUrl, desc: log.details });
      setEmergencyModalOpen(true);
      setCurrentStatus('FALL_DETECTED'); // 强制更新状态为红色警告
      
      // Play alert sound if enabled
      if (settings.soundAlerts) {
        const audio = new Audio('https://actions.google.com/sounds/v1/alarms/alarm_clock.ogg');
        audio.loop = true;
        audio.play().catch(e => console.log("Audio play failed (policy):", e));
        (window as any).currentAlarm = audio;
      }
      
      // Trigger Push Notification if enabled
      if (settings.pushNotifications && "Notification" in window && Notification.permission === "granted") {
        new Notification("SafeGuard Alert", {
           body: "Fall Detected! Immediate attention required.",
           icon: "/icon.png" // Placeholder
        });
      }
    }
  };

  const dismissEmergency = () => {
    setEmergencyModalOpen(false);
    setCurrentStatus('SAFE'); // 重置为安全状态
    // 注意：这里我们不自动 setIsMonitoring(true)，
    // 因为用户可能需要处理完现场后再手动开启监控。
    setIsMonitoring(true); 
    
    if ((window as any).currentAlarm) {
        ((window as any).currentAlarm as HTMLAudioElement).pause();
        (window as any).currentAlarm = null;
    }
  };

  const addLog = (log: MonitoringLog) => {
    // 1. 始终更新实时状态（用于侧边栏图标显示）
    setCurrentStatus(log.status === 'FALL_DETECTED' ? 'FALL_DETECTED' : 'SAFE');

    // 2. 【核心修改】只记录跌倒日志，忽略 Safe 日志
    if (log.status === 'FALL_DETECTED') {
        setLogs(prev => [log, ...prev].slice(0, 50)); // Keep last 50
    }
  };
  
  // Periodically update summary
  useEffect(() => {
      if(logs.length > 0 && logs.length % 5 === 0) {
          generateSafetyReport(logs.map(l => l.details)).then(setSafetySummary);
      }
  }, [logs.length]);

  // Request Notification Permission on mount
  useEffect(() => {
    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission();
    }
  }, []);

  return (
    <div className="flex h-screen w-full bg-gray-50 font-sans text-slate-900">
      
      {/* Sidebar Navigation */}
      <nav className="w-20 lg:w-72 bg-white border-r border-gray-100 flex flex-col justify-between hidden md:flex z-10 shadow-sm">
        <div>
          <div className="h-24 flex items-center justify-center lg:justify-start lg:px-8 border-b border-gray-50">
            <div className="w-10 h-10 bg-medical-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-medical-200/50">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
            </div>
            <span className="ml-3 font-extrabold text-slate-800 text-2xl hidden lg:block tracking-tight">SafeGuard</span>
          </div>

          <div className="p-6 space-y-3">
            <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-4 hidden lg:block">Menu</div>
            <button 
              onClick={() => setView(AppView.DASHBOARD)}
              className={`w-full flex items-center p-3.5 rounded-2xl transition-all duration-200 group ${view === AppView.DASHBOARD ? 'bg-medical-50 text-medical-700 shadow-sm' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'}`}
            >
              <svg className={`w-6 h-6 lg:mr-3 transition-colors ${view === AppView.DASHBOARD ? 'text-medical-600' : 'text-gray-400 group-hover:text-gray-600'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z"></path></svg>
              <span className="hidden lg:block font-medium">Dashboard</span>
            </button>
            <button 
               onClick={() => setView(AppView.CONTACTS)}
               className={`w-full flex items-center p-3.5 rounded-2xl transition-all duration-200 group ${view === AppView.CONTACTS ? 'bg-medical-50 text-medical-700 shadow-sm' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'}`}
            >
              <svg className={`w-6 h-6 lg:mr-3 transition-colors ${view === AppView.CONTACTS ? 'text-medical-600' : 'text-gray-400 group-hover:text-gray-600'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"></path></svg>
              <span className="hidden lg:block font-medium">Care Circle</span>
            </button>
             <button 
               onClick={() => setView(AppView.HISTORY)}
               className={`w-full flex items-center p-3.5 rounded-2xl transition-all duration-200 group ${view === AppView.HISTORY ? 'bg-medical-50 text-medical-700 shadow-sm' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'}`}
            >
              <svg className={`w-6 h-6 lg:mr-3 transition-colors ${view === AppView.HISTORY ? 'text-medical-600' : 'text-gray-400 group-hover:text-gray-600'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
              <span className="hidden lg:block font-medium">History Logs</span>
            </button>
            <button 
               onClick={() => setView(AppView.SETTINGS)}
               className={`w-full flex items-center p-3.5 rounded-2xl transition-all duration-200 group ${view === AppView.SETTINGS ? 'bg-medical-50 text-medical-700 shadow-sm' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'}`}
            >
              <svg className={`w-6 h-6 lg:mr-3 transition-colors ${view === AppView.SETTINGS ? 'text-medical-600' : 'text-gray-400 group-hover:text-gray-600'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
              <span className="hidden lg:block font-medium">Settings</span>
            </button>
          </div>
        </div>
        
        {/* Real-time Status Widget (Modified) */}
        <div className="p-6">
           <div className={`rounded-2xl p-5 text-white shadow-xl transition-colors duration-500 ${
             emergencyModalOpen || currentStatus === 'FALL_DETECTED' ? 'bg-red-600 shadow-red-200 animate-pulse' :
             !isMonitoring ? 'bg-slate-900 shadow-slate-200' :
             'bg-emerald-600 shadow-emerald-200'
           }`}>
             <p className="text-xs font-medium text-white/70 mb-3 uppercase tracking-wider">Real-time Status</p>
             
             {/* 状态逻辑显示 */}
             {emergencyModalOpen || currentStatus === 'FALL_DETECTED' ? (
                 // 1. 紧急状态 (即使 isMonitoring 已自动变为 false，这里优先级最高)
                <div className="flex items-center gap-3">
                   <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>
                   <div>
                      <p className="font-bold text-lg leading-none">WARNING</p>
                      <p className="text-xs text-red-100 font-medium mt-1">Fall Detected!</p>
                   </div>
                </div>
             ) : !isMonitoring ? (
                 // 2. 暂停状态 (灰色)
                <div className="flex items-center gap-3">
                   <span className="w-3 h-3 rounded-full bg-gray-500"></span>
                   <p className="font-bold text-sm">Monitoring Paused</p>
                </div>
             ) : (
                 // 3. 安全监控中 (绿色 Safe 盾牌)
                <div className="flex items-center gap-3">
                   <div className="relative">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <svg className="w-8 h-8 text-white relative z-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                   </div>
                   <div>
                      <p className="font-bold text-lg leading-none">SAFE</p>
                      <p className="text-xs text-emerald-100 font-medium mt-1">Area Secure</p>
                   </div>
                </div>
             )}
           </div>
        </div>
      </nav>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col overflow-hidden relative bg-gray-50/50">
        {/* Mobile Header */}
        <header className="md:hidden h-16 bg-white border-b border-gray-100 flex items-center justify-between px-4 z-20 sticky top-0">
             <div className="font-bold text-slate-800 text-lg flex items-center gap-2">
                <div className="w-8 h-8 bg-medical-600 rounded-lg flex items-center justify-center text-white">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                </div>
                SafeGuard
             </div>
             <button onClick={() => setIsMonitoring(!isMonitoring)} className={`${isMonitoring ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'} px-4 py-1.5 rounded-full text-sm font-bold transition-colors`}>
                 {isMonitoring ? 'ON' : 'OFF'}
             </button>
        </header>

        {/* Dynamic Views */}
        <div className="flex-1 overflow-y-auto p-4 lg:p-10">
            
            {view === AppView.DASHBOARD && (
              <div className="max-w-7xl mx-auto space-y-8">
                
                {/* Header */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Dashboard</h1>
                    <p className="text-slate-500 mt-1">Real-time AI monitoring console</p>
                  </div>
                  <div className="flex items-center gap-3 bg-white px-4 py-2 rounded-full border border-gray-200 shadow-sm text-sm font-medium text-slate-600 hidden md:flex">
                     <span>Last updated: {new Date().toLocaleTimeString()}</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
                  {/* Left Column (Camera & Controls) */}
                  <div className="xl:col-span-2 space-y-8">
                    {/* Camera Feed Card */}
                    <div className="bg-white p-2 rounded-[2rem] shadow-sm border border-gray-100">
                      <div className="aspect-video relative rounded-3xl overflow-hidden bg-slate-950 shadow-inner">
                         <CameraMonitor 
                            isActive={isMonitoring} 
                            onFallDetected={handleFallDetected}
                            onLogEntry={addLog}
                         />
                      </div>
                    </div>

                    {/* Controls & Summary Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                       <button 
                          onClick={() => setIsMonitoring(!isMonitoring)}
                          className={`relative overflow-hidden rounded-[2rem] p-8 text-left transition-all duration-300 group ${
                            isMonitoring 
                              ? 'bg-white border-2 border-medical-500 text-medical-700 shadow-md'
                              : 'bg-medical-600 text-white shadow-xl shadow-medical-200 hover:shadow-2xl hover:bg-medical-700'
                          }`}
                       >
                          <div className="relative z-10 h-full flex flex-col justify-between gap-6">
                             <div className={`p-4 rounded-2xl w-fit transition-colors ${isMonitoring ? 'bg-medical-50' : 'bg-white/20'}`}>
                                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"></path></svg>
                             </div>
                             <div>
                                <h3 className="font-bold text-2xl tracking-tight">{isMonitoring ? 'Stop Monitoring' : 'Start Monitoring'}</h3>
                                <p className={`text-sm mt-2 font-medium ${isMonitoring ? 'text-medical-600/80' : 'text-white/80'}`}>
                                  {isMonitoring ? 'System is actively analyzing video feed.' : 'Tap to activate AI surveillance.'}
                                </p>
                             </div>
                          </div>
                       </button>
                       
                       <div className="bg-white p-8 rounded-[2rem] border border-gray-100 shadow-sm flex flex-col hover:shadow-md transition-shadow">
                           <div className="flex items-center gap-3 mb-4">
                              <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl">
                                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                              </div>
                              <span className="text-slate-900 font-bold text-lg">Safety Insight</span>
                           </div>
                           <p className="text-slate-600 font-medium leading-relaxed">
                               {safetySummary}
                           </p>
                       </div>
                    </div>
                  </div>

                  {/* Right Column (Activity Feed) */}
                  <div className="space-y-8">
                     <div className="bg-white rounded-[2rem] shadow-sm border border-gray-100 flex flex-col h-[600px] xl:h-[calc(100%-8rem)]">
                        <div className="p-8 border-b border-gray-50 flex justify-between items-center bg-white rounded-t-[2rem]">
                            <h3 className="font-bold text-slate-800 text-xl">Activity Feed</h3>
                            <span className="text-xs font-bold bg-slate-100 text-slate-500 px-3 py-1.5 rounded-full">{logs.length} Events</span>
                        </div>
                        
                        <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar relative">
                          {logs.length === 0 && (
                              <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-400 p-8 text-center">
                                  <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mb-4">
                                      <svg className="w-8 h-8 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                                  </div>
                                  <p className="font-medium">No activity recorded yet.</p>
                                  <p className="text-sm mt-1">Start monitoring to begin logging.</p>
                              </div>
                          )}
                          {logs.map((log, index) => (
                            <div key={log.id} className="relative pl-8 group">
                              {/* Timeline Connector */}
                              <div className="absolute left-[11px] top-3 bottom-[-24px] w-0.5 bg-gray-100 group-last:bg-transparent"></div>
                              {/* Status Dot */}
                              <div className={`absolute left-0 top-1.5 w-6 h-6 rounded-full border-4 border-white shadow-sm z-10 ${log.status === 'FALL_DETECTED' ? 'bg-red-500' : 'bg-emerald-500'}`}></div>
                              
                              <div className="bg-gray-50/80 hover:bg-white border border-transparent hover:border-gray-200 hover:shadow-sm p-4 rounded-2xl transition-all duration-200">
                                 <div className="flex justify-between items-start mb-2">
                                    <span className={`text-xs font-bold px-2 py-0.5 rounded ${log.status === 'FALL_DETECTED' ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}`}>
                                        {log.status === 'FALL_DETECTED' ? 'CRITICAL' : 'SAFE'}
                                    </span>
                                    <span className="text-xs font-medium text-gray-400">{log.timestamp.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                                 </div>
                                 <p className="text-sm text-slate-700 leading-snug">{log.details}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                     </div>
                     
                     {/* Mini Contact Widget */}
                     <div className="bg-slate-900 rounded-[2rem] p-6 text-white shadow-xl relative overflow-hidden group">
                        <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:opacity-20 transition-opacity">
                            <svg className="w-32 h-32" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 3c1.66 0 3 1.34 3 3s-1.34 3-3 3-3-1.34-3-3 1.34-3 3-3zm0 14.2c-2.5 0-4.71-1.28-6-3.22.03-1.99 4-3.08 6-3.08 1.99 0 5.97 1.09 6 3.08-1.29 1.94-3.5 3.22-6 3.22z"/></svg>
                        </div>
                        <div className="relative z-10">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="font-bold text-lg">Care Circle</h3>
                                <button onClick={() => setView(AppView.CONTACTS)} className="p-2 hover:bg-white/10 rounded-full transition-colors">
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7"></path></svg>
                                </button>
                            </div>
                            <div className="flex -space-x-3 mb-6">
                                {contacts.slice(0, 5).map(c => (
                                    <div key={c.id} className="w-10 h-10 rounded-full bg-slate-700 border-2 border-slate-900 flex items-center justify-center text-xs font-bold text-white shadow-sm ring-2 ring-slate-800">
                                        {c.name.charAt(0)}
                                    </div>
                                ))}
                                <button onClick={() => setView(AppView.CONTACTS)} className="w-10 h-10 rounded-full bg-medical-600 border-2 border-slate-900 flex items-center justify-center text-xs font-bold text-white shadow-sm ring-2 ring-slate-800 hover:bg-medical-500 transition-colors">
                                    +
                                </button>
                            </div>
                            <p className="text-sm text-slate-400 font-medium">Automatic alerts active for {contacts.filter(c => c.notifyOnFall).length} contacts.</p>
                        </div>
                     </div>
                  </div>
                </div>
              </div>
            )}

            {view === AppView.CONTACTS && (
                <div className="max-w-4xl mx-auto h-full">
                    <div className="mb-8">
                        <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Care Circle</h1>
                        <p className="text-slate-500 mt-1">Manage emergency contacts and notifications</p>
                    </div>
                    <Contacts contacts={contacts} setContacts={setContacts} />
                </div>
            )}
             
            {view === AppView.HISTORY && (
                 <div className="max-w-6xl mx-auto h-full flex flex-col">
                    <div className="flex items-center justify-between mb-8">
                       <div>
                         <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Event History</h1>
                         <p className="text-slate-500 mt-1">Detailed log of all system activities and detections</p>
                       </div>
                       <div className="flex gap-3">
                         <button className="hidden sm:flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 text-slate-600 rounded-xl text-sm font-semibold hover:bg-gray-50 transition-colors shadow-sm">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z"></path></svg>
                            Filter
                         </button>
                         <button className="hidden sm:flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 text-slate-600 rounded-xl text-sm font-semibold hover:bg-gray-50 transition-colors shadow-sm">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
                            Export CSV
                         </button>
                       </div>
                    </div>

                    <div className="bg-white rounded-[2rem] shadow-sm border border-gray-100 flex-1 overflow-hidden flex flex-col">
                       <div className="overflow-y-auto flex-1 custom-scrollbar">
                          <table className="w-full text-left border-collapse">
                            <thead className="bg-gray-50/80 sticky top-0 z-10 backdrop-blur-sm border-b border-gray-100">
                                <tr>
                                    <th className="p-6 text-xs font-bold text-slate-400 uppercase tracking-wider">Timestamp</th>
                                    <th className="p-6 text-xs font-bold text-slate-400 uppercase tracking-wider">Status</th>
                                    <th className="p-6 text-xs font-bold text-slate-400 uppercase tracking-wider">Analysis</th>
                                    <th className="p-6 text-xs font-bold text-slate-400 uppercase tracking-wider w-1/2">Details</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {logs.map(log => (
                                    <tr key={log.id} className="hover:bg-blue-50/30 transition-colors group">
                                        <td className="p-6 whitespace-nowrap">
                                            <div className="text-sm font-bold text-slate-700">{log.timestamp.toLocaleDateString()}</div>
                                            <div className="text-xs font-medium text-slate-400">{log.timestamp.toLocaleTimeString()}</div>
                                        </td>
                                        <td className="p-6">
                                            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold shadow-sm ${
                                                log.status === 'FALL_DETECTED' 
                                                ? 'bg-red-50 text-red-600 border border-red-100' 
                                                : 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                                            }`}>
                                                <span className={`w-1.5 h-1.5 rounded-full ${log.status === 'FALL_DETECTED' ? 'bg-red-500' : 'bg-emerald-500'}`}></span>
                                                {log.status === 'FALL_DETECTED' ? 'FALL DETECTED' : 'SAFE'}
                                            </span>
                                        </td>
                                        <td className="p-6">
                                           <div className="flex flex-col gap-1">
                                                <div className="flex items-center justify-between text-xs font-semibold text-slate-500 mb-1">
                                                    <span>Confidence</span>
                                                    <span>{log.confidence}%</span>
                                                </div>
                                                <div className="w-24 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                                                    <div 
                                                        className={`h-full rounded-full ${log.confidence > 80 ? 'bg-blue-500' : 'bg-blue-300'}`} 
                                                        style={{ width: `${log.confidence}%` }}
                                                    ></div>
                                                </div>
                                           </div>
                                        </td>
                                        <td className="p-6">
                                           <p className="text-sm font-medium text-slate-600 leading-relaxed max-w-xl">{log.details}</p>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                          </table>
                          {logs.length === 0 && (
                            <div className="flex flex-col items-center justify-center h-96 text-gray-400">
                               <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mb-4">
                                   <svg className="w-10 h-10 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
                               </div>
                               <h3 className="text-lg font-bold text-slate-600">No events recorded</h3>
                               <p className="text-slate-400">System logs will appear here once monitoring begins.</p>
                            </div>
                          )}
                       </div>
                    </div>
                 </div>
            )}
            
            {view === AppView.SETTINGS && (
              <div className="max-w-4xl mx-auto h-full">
                <div className="mb-8">
                   <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Settings</h1>
                   <p className="text-slate-500 mt-1">Configure alerts, notifications, and system preferences</p>
                </div>

                <div className="bg-white rounded-[2rem] shadow-sm border border-gray-100 overflow-hidden">
                   <div className="p-8 space-y-10">
                      {/* Notifications Section */}
                      <section>
                         <h3 className="text-xl font-bold text-slate-800 mb-6 flex items-center gap-2">
                           <svg className="w-6 h-6 text-medical-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"></path></svg>
                           Notification Preferences
                         </h3>
                         <div className="space-y-2">
                           <Toggle 
                              label="Push Notifications" 
                              description="Receive browser notifications instantly when a fall is detected." 
                              checked={settings.pushNotifications} 
                              onChange={(val) => setSettings({...settings, pushNotifications: val})} 
                           />
                           <Toggle 
                              label="SMS Alerts" 
                              description="Automatically send text messages to your emergency contacts." 
                              checked={settings.smsAlerts} 
                              onChange={(val) => setSettings({...settings, smsAlerts: val})} 
                           />
                           <Toggle 
                              label="Email Reports" 
                              description="Receive a daily digest of safety summaries via email." 
                              checked={settings.emailAlerts} 
                              onChange={(val) => setSettings({...settings, emailAlerts: val})} 
                           />
                         </div>
                      </section>

                      <hr className="border-gray-100" />

                      {/* System Section */}
                      <section>
                        <h3 className="text-xl font-bold text-slate-800 mb-6 flex items-center gap-2">
                           <svg className="w-6 h-6 text-medical-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
                           System Configuration
                         </h3>
                         <div className="space-y-6">
                           <Toggle 
                              label="Sound Alerts" 
                              description="Play a loud alarm sound on this device when a fall is detected." 
                              checked={settings.soundAlerts} 
                              onChange={(val) => setSettings({...settings, soundAlerts: val})} 
                           />
                           
                           <div className="py-4">
                              <div className="flex justify-between items-center mb-4">
                                <div>
                                   <h4 className="text-base font-bold text-slate-800">Emergency Countdown Duration</h4>
                                   <p className="text-sm text-slate-500 mt-1">Time to wait before contacting emergency services.</p>
                                </div>
                                <span className="text-2xl font-bold text-medical-600 tabular-nums">{settings.countdownDuration}s</span>
                              </div>
                              <input 
                                type="range" 
                                min="5" 
                                max="60" 
                                step="5"
                                value={settings.countdownDuration}
                                onChange={(e) => setSettings({...settings, countdownDuration: parseInt(e.target.value)})}
                                className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-medical-600"
                              />
                              <div className="flex justify-between text-xs text-gray-400 mt-2 font-medium">
                                <span>5s (Fastest)</span>
                                <span>60s (Slower)</span>
                              </div>
                           </div>
                         </div>
                      </section>
                   </div>
                   <div className="bg-gray-50/50 p-6 border-t border-gray-100 flex justify-end">
                      <button className="bg-white border border-gray-300 text-gray-700 font-semibold py-2 px-4 rounded-xl hover:bg-gray-50 mr-3">Reset to Defaults</button>
                      <button 
                        onClick={() => setView(AppView.DASHBOARD)}
                        className="bg-medical-600 text-white font-semibold py-2 px-6 rounded-xl hover:bg-medical-700 shadow-md shadow-medical-200"
                      >
                          Save Changes
                      </button>
                   </div>
                </div>
              </div>
            )}

        </div>
        
        {/* Mobile Navigation Bottom Bar */}
        <div className="md:hidden bg-white border-t border-gray-100 flex justify-around p-3 fixed bottom-0 w-full z-10 pb-6 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)]">
             <button onClick={() => setView(AppView.DASHBOARD)} className={`flex flex-col items-center p-2 rounded-xl transition-colors ${view === AppView.DASHBOARD ? 'text-medical-600 bg-medical-50' : 'text-gray-400'}`}>
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16"></path></svg>
                <span className="text-[10px] font-bold mt-1">Monitor</span>
             </button>
             <button onClick={() => setView(AppView.CONTACTS)} className={`flex flex-col items-center p-2 rounded-xl transition-colors ${view === AppView.CONTACTS ? 'text-medical-600 bg-medical-50' : 'text-gray-400'}`}>
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"></path></svg>
                <span className="text-[10px] font-bold mt-1">Contacts</span>
             </button>
             <button onClick={() => setView(AppView.HISTORY)} className={`flex flex-col items-center p-2 rounded-xl transition-colors ${view === AppView.HISTORY ? 'text-medical-600 bg-medical-50' : 'text-gray-400'}`}>
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                <span className="text-[10px] font-bold mt-1">History</span>
             </button>
             <button onClick={() => setView(AppView.SETTINGS)} className={`flex flex-col items-center p-2 rounded-xl transition-colors ${view === AppView.SETTINGS ? 'text-medical-600 bg-medical-50' : 'text-gray-400'}`}>
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
                <span className="text-[10px] font-bold mt-1">Settings</span>
             </button>
        </div>
      </main>

      <EmergencyModal 
        isOpen={emergencyModalOpen} 
        onDismiss={dismissEmergency} 
        contacts={contacts} 
        description={currentFallDetails.desc}
        imageUrl={currentFallDetails.image}
        countdownDuration={settings.countdownDuration}
      />
    </div>
  );
}
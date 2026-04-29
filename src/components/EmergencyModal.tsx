import React, { useEffect,useState } from 'react';
import { Contact } from '../types';

interface EmergencyModalProps {
  isOpen: boolean;
  onDismiss: () => void;
  contacts: Contact[];
  imageUrl?: string;
  description: string;
  countdownDuration?: number;
}

export const EmergencyModal: React.FC<EmergencyModalProps> = ({ 
  isOpen, 
  onDismiss, 
  contacts, 
  imageUrl, 
  description,
  countdownDuration = 10
}) => {
  const [countdown, setCountdown] = useState(countdownDuration);
  const [alertSent, setAlertSent] = useState(false);
  const [sendingStatus, setSendingStatus] = useState<string>("");
  
  // Reset state whenever the modal opens
  useEffect(() => {
    if (isOpen) {
      setCountdown(countdownDuration);
      setAlertSent(false);
      setSendingStatus("");
    }
  }, [isOpen, countdownDuration]);

  // Timer logic
  useEffect(() => {
    let timer: number;
    if (isOpen && countdown > 0 && !alertSent) {
      timer = window.setInterval(() => {
        setCountdown((prev) => prev - 1);
      }, 1000);
    } else if (isOpen && countdown === 0 && !alertSent) {
      handleSendAlerts();
    }
    return () => clearInterval(timer);
  }, [isOpen, countdown, alertSent]);

  const handleSendAlerts = async () => {
    setAlertSent(true);
    setSendingStatus("Connecting to local email alert system...");
    
    const activeContacts = contacts.filter(c => c.notifyOnFall);
    
    if (activeContacts.length === 0) {
        setSendingStatus("No active contacts to notify.");
        return;
    }

    // Trigger alerts via Local Python Backend
    let successCount = 0;
    
    for (const contact of activeContacts) {
        try {
            // 修改这里：参数由 phone 改为 email
            // 确保你的 Python main.py 已更新接收 'email' 参数
            await fetch(`http://localhost:8000/alert?email=${encodeURIComponent(contact.email || '')}`, {
                method: 'POST'
            });
            successCount++;
        } catch (error) {
            console.error(`Failed to alert ${contact.name}:`, error);
        }
    }

    if (successCount > 0) {
        setSendingStatus(`Successfully triggered email alerts for ${successCount} contact(s).`);
    } else {
        setSendingStatus("Failed to connect to local alert system. Check server.");
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-80 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border-4 border-alert-500 animate-pulse-fast">
        
        {/* Header */}
        <div className="bg-alert-600 p-4 text-white text-center">
          <h2 className="text-3xl font-black uppercase tracking-widest">Fall Detected!</h2>
          <p className="text-alert-100 font-semibold mt-1">Immediate Assistance Required</p>
        </div>

        {/* Content */}
        <div className="p-6">
          <div className="mb-4 text-center">
             {imageUrl && (
                 <img src={imageUrl} alt="Fall Evidence" className="w-full h-48 object-cover rounded-lg border-2 border-gray-300 mb-4" />
             )}
             <p className="text-gray-700 font-medium text-lg">AI Analysis: {description}</p>
          </div>

          {!alertSent ? (
            <div className="text-center space-y-4">
              <div className="text-6xl font-bold text-alert-600 tabular-nums">
                {countdown}s
              </div>
              <p className="text-gray-600">Sending emergency emails to {contacts.filter(c => c.notifyOnFall).length} contacts automatically.</p>
              
              <div className="flex gap-4 justify-center mt-6">
                 <button 
                  onClick={onDismiss}
                  className="flex-1 bg-gray-200 hover:bg-gray-300 text-gray-800 font-bold py-4 px-6 rounded-xl text-lg transition-colors"
                >
                  I'm Okay (Cancel)
                </button>
                <button 
                  onClick={handleSendAlerts}
                  className="flex-1 bg-alert-600 hover:bg-alert-700 text-white font-bold py-4 px-6 rounded-xl text-lg transition-colors shadow-lg"
                >
                  Help Now!
                </button>
              </div>
            </div>
          ) : (
            <div className="text-center py-6">
              <div className={`w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4 ${sendingStatus.includes("Failed") ? 'bg-red-100 text-red-600' : 'bg-green-100 text-green-600'}`}>
                {sendingStatus.includes("Failed") ? (
                     <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                ) : (
                     <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path></svg>
                )}
              </div>
              <h3 className="text-2xl font-bold text-gray-900 mb-2">{sendingStatus.includes("Failed") ? "Connection Error" : "Alerts Sent"}</h3>
              <p className="text-gray-600 mb-6">{sendingStatus}</p>
              <button 
                onClick={onDismiss}
                className="bg-medical-600 text-white font-bold py-3 px-8 rounded-lg hover:bg-medical-700"
              >
                Close
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
import React, { useState } from 'react';
import { Contact } from '../types';

interface ContactsProps {
  contacts: Contact[];
  setContacts: React.Dispatch<React.SetStateAction<Contact[]>>;
}

export const Contacts: React.FC<ContactsProps> = ({ contacts, setContacts }) => {
  const [isAdding, setIsAdding] = useState(false);
  // 初始化状态，重点关注 email
  const [newContact, setNewContact] = useState<Partial<Contact>>({
    name: '', relationship: '', phone: '', email: '', notifyOnFall: true
  });

  const handleAdd = () => {
    // 修改校验逻辑：检查 email 而不是 phone
    if (newContact.name && newContact.email) {
      setContacts([...contacts, { ...newContact, id: Date.now().toString() } as Contact]);
      setIsAdding(false);
      setNewContact({ name: '', relationship: '', phone: '', email: '', notifyOnFall: true });
    }
  };

  const handleDelete = (id: string) => {
    setContacts(contacts.filter(c => c.id !== id));
  };

  const handleTestMessage = (contact: Contact) => {
      // 修改提示信息为 Email
      alert(`Simulation: Sending test Email to ${contact.name} at ${contact.email}.\n\n"This is a test message from SafeGuard."`);
  };

  return (
    <div className="bg-white rounded-3xl shadow-sm border border-gray-100 h-full overflow-hidden flex flex-col">
      <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
        <div>
           <h2 className="text-xl font-bold text-gray-800">Care Circle</h2>
           <p className="text-sm text-gray-500">Emergency contacts notified during alerts</p>
        </div>
        <button 
          onClick={() => setIsAdding(!isAdding)}
          className="bg-medical-600 hover:bg-medical-700 text-white p-2 rounded-full transition-colors"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4"></path></svg>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        {isAdding && (
          <div className="bg-medical-50 border border-medical-100 rounded-xl p-4 mb-4 space-y-3 animate-pulse-fast transition-all duration-300 ring-2 ring-medical-200">
            <h3 className="font-semibold text-medical-900">Add New Contact</h3>
            <input 
              placeholder="Name" 
              className="w-full p-2 rounded border border-gray-200 focus:border-medical-500 outline-none"
              value={newContact.name}
              onChange={e => setNewContact({...newContact, name: e.target.value})}
            />
            <input 
              placeholder="Relationship" 
              className="w-full p-2 rounded border border-gray-200 focus:border-medical-500 outline-none"
              value={newContact.relationship}
              onChange={e => setNewContact({...newContact, relationship: e.target.value})}
            />
            {/* 修改输入框为 Email Address，绑定 email 字段 */}
            <input 
              placeholder="Email Address" 
              className="w-full p-2 rounded border border-gray-200 focus:border-medical-500 outline-none"
              value={newContact.email}
              onChange={e => setNewContact({...newContact, email: e.target.value})}
            />
             <div className="flex items-center gap-2">
                <input 
                    type="checkbox" 
                    id="notify" 
                    checked={newContact.notifyOnFall} 
                    onChange={e => setNewContact({...newContact, notifyOnFall: e.target.checked})}
                />
                <label htmlFor="notify" className="text-sm text-gray-600">Auto-notify on Fall</label>
            </div>
            <div className="flex gap-2 pt-2">
              <button onClick={handleAdd} className="bg-medical-600 text-white px-4 py-1.5 rounded-lg text-sm font-medium">Save</button>
              <button onClick={() => setIsAdding(false)} className="text-gray-500 px-4 py-1.5 text-sm">Cancel</button>
            </div>
          </div>
        )}

        {contacts.length === 0 && !isAdding && (
             <div className="text-center py-10 text-gray-400">
                 <p>No contacts added yet.</p>
                 <p className="text-sm">Add family members or caregivers via email.</p>
             </div>
        )}

        {contacts.map(contact => (
          <div key={contact.id} className="group bg-white border border-gray-100 hover:border-medical-200 rounded-xl p-4 shadow-sm hover:shadow-md transition-all">
            <div className="flex justify-between items-start">
              <div className="flex items-center gap-3">
                 <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center text-gray-500 font-bold text-lg">
                     {contact.name.charAt(0)}
                 </div>
                 <div>
                    <h3 className="font-bold text-gray-800">{contact.name}</h3>
                    <p className="text-xs text-medical-600 font-medium uppercase tracking-wide">{contact.relationship}</p>
                 </div>
              </div>
              <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={() => handleTestMessage(contact)} title="Send Test Email" className="p-1.5 text-gray-400 hover:text-medical-600">
                     {/* 保持发送图标不变，或者可以根据需要更换 */}
                     <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"></path></svg>
                  </button>
                  <button onClick={() => handleDelete(contact.id)} title="Remove" className="p-1.5 text-gray-400 hover:text-red-500">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                  </button>
              </div>
            </div>
            
            <div className="mt-3 flex flex-col gap-1 text-sm text-gray-600 pl-12">
               <div className="flex items-center gap-2">
                   {/* 更换为邮件图标 */}
                   <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"></path></svg>
                   {/* 显示 email 而不是 phone */}
                   {contact.email}
               </div>
               <div className="flex items-center gap-2">
                   <span className={`w-2 h-2 rounded-full ${contact.notifyOnFall ? 'bg-green-500' : 'bg-gray-300'}`}></span>
                   <span className="text-xs text-gray-400">{contact.notifyOnFall ? 'Auto-notify enabled' : 'Auto-notify disabled'}</span>
               </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
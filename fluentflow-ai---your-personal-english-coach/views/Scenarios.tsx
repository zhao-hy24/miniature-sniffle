
import React, { useState } from 'react';
import { Scenario, Message } from '../types';
import { GoogleGenAI } from '@google/genai';

const SCENARIOS: Scenario[] = [
  { id: '1', title: 'Coffee Shop', description: 'Order your morning coffee and manage a payment issue.', difficulty: 'Beginner', icon: 'fa-mug-hot' },
  { id: '2', title: 'Job Interview', description: 'Present your background and answer tricky questions.', difficulty: 'Advanced', icon: 'fa-briefcase' },
  { id: '3', title: 'Booking a Hotel', description: 'Handle room requirements and price negotiations.', difficulty: 'Intermediate', icon: 'fa-hotel' },
  { id: '4', title: 'Doctor Visit', description: 'Describe symptoms and understand prescriptions.', difficulty: 'Intermediate', icon: 'fa-user-nurse' },
];

const Scenarios: React.FC = () => {
  const [selectedScenario, setSelectedScenario] = useState<Scenario | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const startScenario = (scenario: Scenario) => {
    setSelectedScenario(scenario);
    setMessages([
      { 
        role: 'assistant', 
        content: `Hi there! Welcome to the ${scenario.title} scenario. I'm ready to roleplay with you. I'll act as the counterpart. What would you like to say first?`, 
        timestamp: new Date() 
      }
    ]);
  };

  const handleSend = async () => {
    if (!input.trim() || !selectedScenario) return;

    const userMessage: Message = { role: 'user', content: input, timestamp: new Date() };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
      const chat = ai.chats.create({
        model: 'gemini-3-flash-preview',
        config: {
          systemInstruction: `You are an AI English roleplay partner. Act as a person in the scenario: "${selectedScenario.title}". ${selectedScenario.description}. Keep your replies natural, conversational, and helpful for a learner. Occasionally provide a small tip if the user makes a clear mistake.`
        }
      });
      
      const response = await chat.sendMessage({ message: input });
      const botMessage: Message = { role: 'assistant', content: response.text || '', timestamp: new Date() };
      setMessages(prev => [...prev, botMessage]);
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  if (selectedScenario) {
    return (
      <div className="max-w-4xl mx-auto flex flex-col h-[calc(100vh-8rem)]">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <button onClick={() => setSelectedScenario(null)} className="p-2 text-slate-500 hover:text-slate-800">
              <i className="fas fa-arrow-left"></i>
            </button>
            <h2 className="text-xl font-bold">{selectedScenario.title}</h2>
          </div>
          <span className="px-3 py-1 bg-blue-100 text-blue-700 text-xs font-bold rounded-full">{selectedScenario.difficulty}</span>
        </div>

        <div className="flex-1 overflow-y-auto bg-white rounded-3xl border border-slate-200 p-6 space-y-4 shadow-inner">
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[80%] px-4 py-3 rounded-2xl ${
                m.role === 'user' ? 'bg-blue-600 text-white rounded-tr-none' : 'bg-slate-100 text-slate-800 rounded-tl-none'
              }`}>
                <p>{m.content}</p>
              </div>
            </div>
          ))}
          {isLoading && (
            <div className="flex justify-start">
              <div className="bg-slate-100 text-slate-400 px-4 py-3 rounded-2xl rounded-tl-none">
                <i className="fas fa-circle-notch fa-spin mr-2"></i> Thinking...
              </div>
            </div>
          )}
        </div>

        <div className="mt-4 flex gap-2">
          <input 
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Type your message..."
            className="flex-1 px-6 py-4 rounded-2xl border border-slate-200 focus:ring-2 focus:ring-blue-500 focus:outline-none"
          />
          <button 
            onClick={handleSend}
            disabled={isLoading}
            className="px-6 py-4 bg-blue-600 text-white rounded-2xl font-bold hover:bg-blue-700 disabled:bg-slate-300 transition-colors shadow-lg shadow-blue-200"
          >
            <i className="fas fa-paper-plane"></i>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-extrabold text-slate-900">Choose a Scenario</h1>
        <p className="text-slate-500 mt-1">Practice makes perfect. Step into real-life situations.</p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {SCENARIOS.map((s) => (
          <div 
            key={s.id} 
            className="bg-white p-6 rounded-3xl border border-slate-200 hover:border-blue-400 hover:shadow-xl hover:shadow-blue-50/50 transition-all cursor-pointer group"
            onClick={() => startScenario(s)}
          >
            <div className="flex items-start justify-between mb-4">
              <div className="w-14 h-14 bg-slate-50 group-hover:bg-blue-50 rounded-2xl flex items-center justify-center text-slate-400 group-hover:text-blue-500 text-2xl transition-colors">
                <i className={`fas ${s.icon}`}></i>
              </div>
              <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider ${
                s.difficulty === 'Beginner' ? 'bg-green-100 text-green-700' : 
                s.difficulty === 'Intermediate' ? 'bg-orange-100 text-orange-700' : 'bg-red-100 text-red-700'
              }`}>
                {s.difficulty}
              </span>
            </div>
            <h3 className="text-xl font-bold text-slate-800 mb-2">{s.title}</h3>
            <p className="text-slate-500 text-sm leading-relaxed mb-6">{s.description}</p>
            <div className="flex items-center text-blue-600 font-bold text-sm">
              Start Practice <i className="fas fa-arrow-right ml-2 group-hover:translate-x-1 transition-transform"></i>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Scenarios;

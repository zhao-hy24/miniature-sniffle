
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { getGeminiClient, encodePCM, decodeBase64, decodeAudioData } from '../services/geminiService';
import { LiveServerMessage, Modality } from '@google/genai';

const Tutor: React.FC = () => {
  const [isActive, setIsActive] = useState(false);
  const [status, setStatus] = useState<'idle' | 'connecting' | 'listening' | 'speaking'>('idle');
  const [error, setError] = useState<string | null>(null);
  
  const audioContextRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const streamRef = useRef<MediaStream | null>(null);
  const sessionRef = useRef<any>(null);

  const startSession = async () => {
    try {
      setStatus('connecting');
      setError(null);
      
      const ai = getGeminiClient();
      const inputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      const outputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      audioContextRef.current = outputCtx;

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-12-2025',
        callbacks: {
          onopen: () => {
            console.log('Session opened');
            setStatus('listening');
            const source = inputCtx.createMediaStreamSource(stream);
            const processor = inputCtx.createScriptProcessor(4096, 1, 1);
            
            processor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              const l = inputData.length;
              const int16 = new Int16Array(l);
              for (let i = 0; i < l; i++) {
                int16[i] = inputData[i] * 32768;
              }
              const pcmBlob = {
                data: encodePCM(new Uint8Array(int16.buffer)),
                mimeType: 'audio/pcm;rate=16000',
              };
              sessionPromise.then(session => session.sendRealtimeInput({ media: pcmBlob }));
            };
            
            source.connect(processor);
            processor.connect(inputCtx.destination);
          },
          onmessage: async (msg: LiveServerMessage) => {
            const base64Audio = msg.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (base64Audio) {
              setStatus('speaking');
              const bytes = decodeBase64(base64Audio);
              const audioBuffer = await decodeAudioData(bytes, outputCtx, 24000, 1);
              
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, outputCtx.currentTime);
              const source = outputCtx.createBufferSource();
              source.buffer = audioBuffer;
              source.connect(outputCtx.destination);
              source.onended = () => {
                sourcesRef.current.delete(source);
                if (sourcesRef.current.size === 0) setStatus('listening');
              };
              source.start(nextStartTimeRef.current);
              nextStartTimeRef.current += audioBuffer.duration;
              sourcesRef.current.add(source);
            }
            if (msg.serverContent?.interrupted) {
              sourcesRef.current.forEach(s => s.stop());
              sourcesRef.current.clear();
              nextStartTimeRef.current = 0;
            }
          },
          onerror: (e) => {
            console.error('API Error', e);
            setError('Connection error. Please try again.');
            setIsActive(false);
          },
          onclose: () => {
            console.log('Session closed');
            setIsActive(false);
          }
        },
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } }
          },
          systemInstruction: 'You are a patient and friendly native English tutor. Engage the user in casual conversation. If they pause or struggle, encourage them. Speak clearly.'
        }
      });
      
      sessionRef.current = await sessionPromise;
      setIsActive(true);
    } catch (err) {
      console.error(err);
      setError('Failed to access microphone or connect to AI.');
      setStatus('idle');
    }
  };

  const stopSession = () => {
    if (sessionRef.current) {
      // Assuming close exists or cleanup logic
      setIsActive(false);
      setStatus('idle');
      streamRef.current?.getTracks().forEach(t => t.stop());
    }
  };

  return (
    <div className="max-w-4xl mx-auto h-[calc(100vh-10rem)] flex flex-col items-center justify-center space-y-12 animate-fadeIn">
      <div className="text-center space-y-4">
        <h1 className="text-4xl font-black text-slate-900">AI Native Tutor</h1>
        <p className="text-slate-500 max-w-md mx-auto">
          No typing required. Just speak naturally and our AI coach will respond in real-time.
        </p>
      </div>

      <div className="relative flex items-center justify-center">
        {/* Animated Rings */}
        {isActive && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className={`w-64 h-64 rounded-full bg-blue-400 opacity-20 animate-ping`}></div>
            <div className={`absolute w-48 h-48 rounded-full bg-blue-300 opacity-30 animate-pulse`}></div>
          </div>
        )}

        <button 
          onClick={isActive ? stopSession : startSession}
          disabled={status === 'connecting'}
          className={`relative z-10 w-40 h-40 rounded-full flex items-center justify-center shadow-2xl transition-all duration-500 scale-in-center ${
            isActive ? 'bg-red-500 hover:bg-red-600' : 'bg-blue-600 hover:bg-blue-700'
          }`}
        >
          {status === 'connecting' ? (
             <i className="fas fa-circle-notch fa-spin text-white text-5xl"></i>
          ) : isActive ? (
            <i className="fas fa-stop text-white text-5xl"></i>
          ) : (
            <i className="fas fa-microphone text-white text-5xl"></i>
          )}
        </button>
      </div>

      <div className="text-center">
        <div className={`px-6 py-2 rounded-full inline-block font-bold text-sm uppercase tracking-widest ${
          status === 'listening' ? 'bg-green-100 text-green-700' :
          status === 'speaking' ? 'bg-blue-100 text-blue-700' :
          status === 'connecting' ? 'bg-orange-100 text-orange-700' : 'bg-slate-100 text-slate-400'
        }`}>
          {status === 'listening' ? 'AI is Listening...' :
           status === 'speaking' ? 'AI is Speaking...' :
           status === 'connecting' ? 'Connecting...' : 'Tutor Offline'}
        </div>
        {error && <p className="mt-4 text-red-500 text-sm font-medium">{error}</p>}
      </div>

      <div className="grid grid-cols-3 gap-8 w-full max-w-2xl pt-8 border-t border-slate-100">
        <div className="text-center">
          <p className="text-slate-400 text-xs font-bold uppercase mb-2">Voice</p>
          <p className="text-slate-800 font-semibold">Zephyr (Native)</p>
        </div>
        <div className="text-center border-x border-slate-100">
          <p className="text-slate-400 text-xs font-bold uppercase mb-2">Accent</p>
          <p className="text-slate-800 font-semibold">Standard US</p>
        </div>
        <div className="text-center">
          <p className="text-slate-400 text-xs font-bold uppercase mb-2">Goal</p>
          <p className="text-slate-800 font-semibold">Fluency Focus</p>
        </div>
      </div>
    </div>
  );
};

export default Tutor;

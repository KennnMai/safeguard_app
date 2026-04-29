import React, { useRef, useEffect, useState, useCallback } from 'react';
import { detectFallByYolo } from '../services/yoloService';
import { MonitoringLog } from '../types';

interface CameraMonitorProps {
  isActive: boolean;
  onFallDetected: (log: MonitoringLog) => void;
  onLogEntry: (log: MonitoringLog) => void;
}

const blobToBase64 = (blob: Blob): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
};

export const CameraMonitor: React.FC<CameraMonitorProps> = ({ isActive, onFallDetected, onLogEntry }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  // Audio Refs
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const intervalRef = useRef<number | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [lastCheck, setLastCheck] = useState<Date | null>(null);
  const [hasAudio, setHasAudio] = useState(false);

  const captureFrame = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) return null;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    
    // Set canvas dimensions to match video
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.8);
  }, []);

const performAnalysis = useCallback(async (frame: string) => {
  setIsAnalyzing(true);

  try {
    const yoloResult = await detectFallByYolo(frame);

    setLastCheck(new Date());

    const log: MonitoringLog = {
      id: Date.now().toString(),
      timestamp: new Date(),
      status: yoloResult.fall_detected ? 'FALL_DETECTED' : 'SAFE',
      details: yoloResult.fall_detected
        ? 'YOLOv11 detected a fall'
        : 'No fall detected',
      confidence: Math.round(yoloResult.confidence * 100),
      imageUrl: yoloResult.fall_detected ? frame : undefined,
    };

    onLogEntry(log);

    if (yoloResult.fall_detected) {
      onFallDetected(log);
    }

  } catch (e) {
    console.error('YOLO analysis failed', e);
  } finally {
    setIsAnalyzing(false);
  }
}, [onFallDetected, onLogEntry]);


  // Setup Camera and Audio
  useEffect(() => {
    let stream: MediaStream | null = null;

    const startMonitoring = async () => {
      try {
        // 请求音视频流
        stream = await navigator.mediaDevices.getUserMedia({ 
          video: { facingMode: 'user' },
          audio: true 
        });
        
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        setStreamError(null);

        // Setup Audio Recorder
        const audioTracks = stream.getAudioTracks();
        if (audioTracks.length > 0) {
            setHasAudio(true);
            const recorder = new MediaRecorder(stream);
            
            recorder.ondataavailable = (e) => {
                if (e.data.size > 0) {
                    audioChunksRef.current.push(e.data);
                }
            };

            // ================== 修改重点在这里 ==================
            recorder.onstop = async () => {
                // 1. 处理数据
                const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
                audioChunksRef.current = []; // 清空

                // 2. 发送分析
                const audioBase64 = await blobToBase64(audioBlob);
                const frame = captureFrame();
                if (frame) {
                    performAnalysis(frame);
                }

                // 3. 【核心修复】延迟重启，避免报错
                setTimeout(() => {
                    // 检查各项状态是否正常，再重启
                    if (isActive && recorder.state === 'inactive' && stream && stream.active) {
                        try {
                            recorder.start();
                        } catch (err) {
                            console.warn("录音重启失败 (忽略):", err);
                        }
                    }
                }, 100); // 等待 100ms
            };
            // ===================================================

            mediaRecorderRef.current = recorder;
            // 首次启动
            try {
                recorder.start();
            } catch (e) {
                console.error("无法启动录音:", e);
            }

        } else {
            setHasAudio(false);
            console.warn("没有检测到麦克风");
        }

        // 定时器：每5秒触发一次停止，从而触发 onstop 进行分析
        intervalRef.current = window.setInterval(() => {
            if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
                mediaRecorderRef.current.stop();
            } else if (!mediaRecorderRef.current) {
                // 纯视频模式 fallback
                const frame = captureFrame();
                if (frame && isActive) {
                    performAnalysis(frame);
                }
            }
        }, 5000);

      } catch (err) {
        console.error("设备访问失败:", err);
        setStreamError("无法访问摄像头或麦克风，请检查权限。");
      }
    };

    if (isActive) {
      startMonitoring();
    } else {
      // Cleanup (清理资源)
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
      }
      if (videoRef.current?.srcObject) {
        const tracks = (videoRef.current.srcObject as MediaStream).getTracks();
        tracks.forEach(track => track.stop());
        videoRef.current.srcObject = null;
      }
      setHasAudio(false);
    }

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, [isActive, captureFrame, performAnalysis]);


  // Simulate Fall Button (For Demo Purposes)
  const handleSimulateFall = () => {
    const frame = captureFrame();
    const log: MonitoringLog = {
      id: Date.now().toString(),
      timestamp: new Date(),
      status: 'FALL_DETECTED',
      details: "Simulated Fall Event triggered by user (Manual Test).",
      confidence: 100,
      imageUrl: frame || undefined
    };
    onFallDetected(log);
    onLogEntry(log);
  };

  return (
    <div className="relative w-full h-full bg-black rounded-3xl overflow-hidden shadow-inner flex items-center justify-center group">
      {streamError ? (
        <div className="text-white text-center p-6">
          <svg className="w-16 h-16 mx-auto mb-4 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>
          <p>{streamError}</p>
        </div>
      ) : (
        <>
          <video 
            ref={videoRef} 
            autoPlay 
            playsInline 
            muted 
            className={`w-full h-full object-cover transition-opacity duration-500 ${isActive ? 'opacity-100' : 'opacity-20'}`}
          />
          <canvas ref={canvasRef} className="hidden" />
          
          {/* Overlay Status */}
          <div className="absolute top-4 left-4 flex gap-2">
             <div className="bg-black/60 backdrop-blur-md px-4 py-2 rounded-full border border-white/10 flex items-center gap-2">
                <div className={`w-3 h-3 rounded-full ${isActive ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`}></div>
                <span className="text-white text-xs font-bold uppercase tracking-wider">
                  {isActive ? 'Live' : 'Paused'}
                </span>
             </div>
             
             {isActive && hasAudio && (
                 <div className="bg-black/60 backdrop-blur-md px-3 py-2 rounded-full border border-white/10 flex items-center gap-2 text-white">
                    <svg className={`w-4 h-4 ${isAnalyzing ? 'text-green-400' : 'text-gray-300'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z"></path></svg>
                    <span className="text-[10px] font-bold uppercase tracking-wider hidden sm:inline">Audio On</span>
                 </div>
             )}
          </div>

          {isActive && (
            <div className="absolute bottom-4 left-4 right-4 flex justify-between items-end">
               <div className="bg-black/60 backdrop-blur-md px-3 py-1.5 rounded-lg border border-white/10">
                 <p className="text-gray-300 text-xs">AI Status</p>
                 <p className="text-white text-sm font-medium flex items-center gap-2">
                   {isAnalyzing ? (
                     <>
                        <svg className="animate-spin h-3 w-3 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        Scanning Scene & Audio...
                     </>
                   ) : (
                      <>Idle {lastCheck && <span className="text-xs text-gray-400 font-normal ml-1">({lastCheck.toLocaleTimeString()})</span>}</>
                   )}
                 </p>
               </div>
               
               {/* Demo Tool */}
               <button 
                onClick={handleSimulateFall}
                className="bg-gray-800/80 hover:bg-gray-700 text-white text-xs px-3 py-2 rounded-lg border border-gray-600 transition-colors opacity-0 group-hover:opacity-100"
               >
                 [DEBUG] Simulate Fall
               </button>
            </div>
          )}
        </>
      )}
      
      {!isActive && !streamError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <p className="text-gray-400 text-lg mb-2">Camera is paused</p>
        </div>
      )}
    </div>
  );
};
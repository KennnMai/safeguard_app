import { AnalysisResult } from '../types';

// Helper to convert Base64 string to Blob for file upload
const base64ToBlob = async (base64: string): Promise<Blob> => {
  const response = await fetch(base64);
  return await response.blob();
};

export const analyzeSituation = async (base64Image: string, base64Audio?: string): Promise<AnalysisResult> => {
  try {
    const formData = new FormData();
    
    // 1. Process Image
    // Ensure the base64 string is formatted correctly for fetch
    const imageBlob = await base64ToBlob(base64Image);
    formData.append('file', imageBlob, 'frame.jpg');

    // 2. Process Audio (Optional)
    if (base64Audio) {
        // Simple check to ensure we have valid audio data
        if (base64Audio.length > 100) {
            const audioBlob = await base64ToBlob(base64Audio);
            formData.append('audio_file', audioBlob, 'audio.webm');
        }
    }

    // 3. Send to Local Python Backend
    // This expects your Python FastAPI server to be running on port 8000
    const response = await fetch('http://localhost:8000/analyze', {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      throw new Error(`Local Backend Error: ${response.statusText}`);
    }

    const data = await response.json();

    return {
      isFall: data.isFall,
      confidence: data.confidence,
      description: data.description || "Local model analysis complete."
    };

  } catch (error) {
    console.error("Local analysis failed - Ensure Python server is running:", error);
    
    // Return safe default to prevent app crash if backend is offline
    return {
      isFall: false,
      confidence: 0,
      description: "Error: Could not connect to local YOLO model. Please ensure the Python backend is running on port 8000."
    };
  }
};

export const generateSafetyReport = async (logs: string[]): Promise<string> => {
  try {
      // Optional: You can implement a '/report' endpoint in Python too
      const response = await fetch('http://localhost:8000/report', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ logs })
      });
      
      if(response.ok) {
          const data = await response.json();
          return data.summary;
      }
      return "Status Normal (Local).";
  } catch (e) {
      return "Local reporting service unavailable.";
  }
}
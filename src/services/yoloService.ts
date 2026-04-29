// 在文件顶部添加导入
import axios from 'axios';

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

export async function detectFallByYolo(
  imageBase64: string
): Promise<YoloDetectResult> {
  // 去掉 data:image/jpeg;base64, 头
  const pureBase64 = imageBase64.split(',')[1];
  
  try {
    const response = await axios.post('http://localhost:8000/detect', {
      image: pureBase64
    });
    
    const backendData = response.data;
    
    // 计算最高置信度
    const maxConfidence = backendData.boxes && backendData.boxes.length > 0
      ? Math.max(...backendData.boxes.map((box: any) => box.conf || 0))
      : 0;
    
    // 映射字段：将后端的 fall 映射为前端的 fall_detected
    return {
      fall_detected: backendData.fall || false,
      confidence: maxConfidence,
      boxes: backendData.boxes || []
    };
    
  } catch (error) {
    console.error('Error in detectFallByYolo:', error);
    // 返回默认值避免前端崩溃
    return {
      fall_detected: false,
      confidence: 0,
      boxes: []
    };
  }
}
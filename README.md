# 🛡️ SafeGuard AI - Fall Detection System

## 📌 Project Overview

SafeGuard AI is a real-time fall detection system based on computer vision.  
It uses a YOLOv11 model to detect human falls from live camera input and provides instant alerts.

This project integrates:
- 🎯 Real-time detection
- 📷 Camera monitoring
- ⚠️ Fall alert system
- 🖥️ Desktop application (Electron)

---

## 🚀 Tech Stack

- Frontend: React + TypeScript
- Backend: Python (YOLOv11)
- AI Model: YOLOv11 (custom trained)
- Desktop: Electron
- Communication: HTTP API

---

## 🎯 Features

- ✅ Real-time fall detection
- ✅ Camera video stream analysis
- ✅ Detection confidence output
- ✅ Alert trigger when fall detected
- ✅ Log system (SAFE / FALL_DETECTED)
- ✅ Snapshot capture on detection

---

## 🖼️ Demo

![alt text](image-1.png)
![alt text](image.png)
---

## ⚙️ How It Works

1. Frontend captures video frames
2. Frames are sent to backend (YOLO model)
3. YOLO detects human posture
4. If fall detected:
   - return result
   - trigger alert
5. Frontend displays status and logs

---

## 📦 Installation & Run

### 1. Clone the project

```bash
git clone https://github.com/KennnMai/safeguard_app.git
cd safeguard_app
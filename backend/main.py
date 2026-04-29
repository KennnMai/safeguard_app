from ultralytics import YOLO
import cv2
import base64
import numpy as np
from fastapi import FastAPI, BackgroundTasks, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import smtplib
from email.mime.text import MIMEText
from email.utils import formataddr
from datetime import datetime
import os

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ===================== 1️⃣ 邮件配置区域 =====================
# 根据你之前提供的信息配置
MAIL_HOST = "smtp.qq.com"
MAIL_USER = "3576094645@qq.com"  # 发件人账号
MAIL_PASS = "ceqkzhsuxzixdaai"   # 授权码
SENDER_EMAIL = "3576094645@qq.com"
SENDER_NAME = "智能关怀系统"

def send_email_task(target_email: str):
    """
    实际执行发送邮件的函数（后台运行）
    """
    if not target_email:
        print("❌ 错误：未提供目标邮箱地址")
        return

    receivers = [target_email]
    
    # 构造邮件内容
    fall_time = datetime.now().strftime("%Y年%m月%d日 %H:%M")
    mail_subject = "【紧急通知】监测到老人跌倒事件"
    mail_content = f"""
    尊敬的用户：
    
    系统于 {fall_time} 检测到跌倒事件。
    
    【事件详情】
    - 时间：{fall_time}
    - 类型：跌倒警报 (AI自动检测)
    - 位置：家庭监控区域
    
    请立即查看监控或联系确认！
    
    (本邮件由智能关怀系统自动发送)
    """

    # 创建邮件对象
    message = MIMEText(mail_content, "plain", "utf-8")
    message["From"] = formataddr((SENDER_NAME, SENDER_EMAIL))
    message["To"] = target_email
    message["Subject"] = mail_subject

    try:
        # QQ邮箱使用 SSL (端口 465)
        smtpObj = smtplib.SMTP_SSL(MAIL_HOST, 465)
        smtpObj.login(MAIL_USER, MAIL_PASS)
        smtpObj.sendmail(SENDER_EMAIL, receivers, message.as_string())
        smtpObj.quit()
        
        print(f"✅ [邮件成功] 已发送至: {target_email}")
        
    except smtplib.SMTPException as e:
        print(f"❌ [邮件失败] SMTP错误: {e}")
    except Exception as e:
        print(f"❌ [邮件失败] 未知错误: {e}")


# ===================== 2️⃣ 模型加载 =====================
# ⚠️ 注意：请确保 backend/models/ 文件夹下有 fall_yolov11n.pt 文件
# 如果你本地没有模型，想先测邮件功能，可以把下面这几行注释掉，改成 model = None
try:
    model_path = "models/fall_yolov11n.pt" 
    if os.path.exists(model_path):
        model = YOLO(model_path)
        print(f"✅ 模型加载成功: {model_path}")
    else:
        # 如果找不到指定路径，尝试找一下当前目录
        if os.path.exists("fall_yolov11n.pt"):
             model = YOLO("fall_yolov11n.pt")
             print("✅ 在根目录找到模型并加载成功")
        else:
             print(f"⚠️ 未找到模型文件: {model_path}，检测功能将不可用")
             model = None
except Exception as e:
    print(f"❌ 模型加载出错: {e}")
    model = None

FALL_CLASS_ID = 1  # ⚠️改成你自己的跌倒类别 index


# ===================== 3️⃣ 报警接口 (新增) =====================
@app.post("/alert")
async def trigger_alert(email: str, background_tasks: BackgroundTasks):
    """
    前端倒计时结束后调用的接口
    """
    if not email:
        raise HTTPException(status_code=400, detail="Email is required")
    
    print(f"⚠️ 收到报警请求，准备发送邮件给: {email}")
    
    # 添加到后台任务，立即返回响应，不让前端卡顿
    background_tasks.add_task(send_email_task, email)
    
    return {"status": "Alert triggered", "recipient": email}


# ===================== 4️⃣ 推理接口 =====================
@app.post("/detect")
async def detect(data: dict):
    # 如果模型没加载（比如没文件），直接返回 False
    if model is None:
        return {"fall": False, "boxes": [], "error": "Model not loaded"}

    try:
        img_base64 = data["image"]
        img_bytes = base64.b64decode(img_base64)
        np_arr = np.frombuffer(img_bytes, np.uint8)
        frame = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)

        # 推理
        results = model(frame, conf=0.5)

        fall_detected = False
        boxes = []

        for r in results:
            for box, cls, conf in zip(r.boxes.xyxy, r.boxes.cls, r.boxes.conf):
                # 检查类别 ID
                if int(cls) == FALL_CLASS_ID:
                    fall_detected = True

                boxes.append({
                    "x1": float(box[0]),
                    "y1": float(box[1]),
                    "x2": float(box[2]),
                    "y2": float(box[3]),
                    "cls": int(cls),
                    "conf": float(conf)
                })

        return {
            "fall": fall_detected,
            "boxes": boxes
        }
    except Exception as e:
        print(f"检测过程出错: {e}")
        return {"fall": False, "boxes": []}

# ===================== 5️⃣ 测试接口 =====================
@app.get("/")
def root():
    status = "running"
    model_status = "loaded" if model else "NOT loaded"
    return {"status": status, "model": model_status}
from typing import Any, Dict

import httpx

from app.core.config import get_settings

SUPPORTED_LANGUAGES = {
    "en": "English",
    "hi": "हिन्दी (Hindi)",
    "bn": "বাংলা (Bengali)",
    "ta": "தமிழ் (Tamil)",
    "kn": "ಕನ್ನಡ (Kannada)",
    "mr": "मराठी (Marathi)",
}

TEMPLATES: Dict[str, Dict[str, str]] = {
    "en": {
        "low": "Air quality in {ward} is {cat} (AQI {aqi}). Normal outdoor activities are safe. Sensitive groups should stay hydrated.",
        "moderate": "Air quality in {ward} is {cat} (AQI {aqi}). Limit prolonged heavy outdoor exertion; children and elderly should take breaks indoors.",
        "high": "Health Alert for {ward}: AQI is {aqi} ({cat}). Wear an N95 mask outdoors, avoid morning/evening roadside exercise, and keep windows closed.",
        "severe": "SEVERE Air Emergency in {ward} (AQI {aqi}). Stay indoors, use air purifiers if available, wear N95 outdoors, and contact local health helpline if breathless.",
    },
    "hi": {
        "low": "{ward} में वायु गुणवत्ता {cat} (AQI {aqi}) है। सामान्य बाहरी गतिविधियाँ सुरक्षित हैं।",
        "moderate": "{ward} में वायु गुणवत्ता {cat} (AQI {aqi}) है। बच्चों और बुजुर्गों को लंबे समय तक बाहर भारी परिश्रम से बचना चाहिए।",
        "high": "{ward} स्वास्थ्य चेतावनी: AQI {aqi} ({cat}) है। बाहर निकलते समय N95 मास्क पहनें और सुबह-शाम सड़क किनारे व्यायाम से बचें।",
        "severe": "{ward} में गंभीर वायु आपातकाल (AQI {aqi})। घर के अंदर रहें, N95 मास्क पहनें और सांस लेने में तकलीफ होने पर डॉक्टर से संपर्क करें।",
    },
    "bn": {
        "low": "{ward}-এ বাতাসের গুণমান {cat} (AQI {aqi})। স্বাভাবিক বাইরের কাজকর্ম নিরাপদ।",
        "moderate": "{ward}-এ বাতাসের গুণমান {cat} (AQI {aqi})। শিশু ও বয়স্করা দীর্ঘক্ষণ বাইরে ভারী পরিশ্রম এড়িয়ে চলুন।",
        "high": "{ward} স্বাস্থ্য সতর্কতা: AQI {aqi} ({cat})। বাইরে বেরোলে N95 মাস্ক পরুন এবং রাস্তার পাশে ব্যায়াম এড়িয়ে চলুন।",
        "severe": "{ward}-এ তীব্র বায়ু দূষণ জরুরি অবস্থা (AQI {aqi})। ঘরের ভিতরে থাকুন ও N95 মাস্ক ব্যবহার করুন।",
    },
    "ta": {
        "low": "{ward} பகுதியில் காற்றின் தரம் {cat} (AQI {aqi}) ஆக உள்ளது. வெளிப்புற செயல்பாடுகள் பாதுகாப்பானவை.",
        "moderate": "{ward} பகுதியில் காற்றின் தரம் {cat} (AQI {aqi}). குழந்தைகள் மற்றும் முதியவர்கள் நீண்ட நேர வெளிப்புற உடற்பயிற்சியை தவிர்க்கவும்.",
        "high": "{ward} சுகாதார எச்சரிக்கை: AQI {aqi} ({cat}). வெளியே செல்லும்போது N95 முகக்கவசம் அணியவும்.",
        "severe": "{ward} பகுதியில் கடுமையான காற்று மாசு அவசரநிலை (AQI {aqi}). வீட்டிற்குள்ளேயே இருக்கவும், N95 முகக்கவசம் அணியவும்.",
    },
    "kn": {
        "low": "{ward} ವಾರ್ಡ್‌ನಲ್ಲಿ ಗಾಳಿಯ ಗುಣಮಟ್ಟ {cat} (AQI {aqi}) ಆಗಿದೆ. ಸಾಮಾನ್ಯ ಹೊರಾಂಗಣ ಚಟುವಟಿಕೆಗಳು ಸುರಕ್ಷಿತವಾಗಿವೆ.",
        "moderate": "{ward} ವಾರ್ಡ್‌ನಲ್ಲಿ ಗಾಳಿಯ ಗುಣಮಟ್ಟ {cat} (AQI {aqi}). ಮಕ್ಕಳು ಮತ್ತು ಹಿರಿಯರು ದೀರ್ಘಕಾಲದ ಹೊರಾಂಗಣ ಶ್ರಮವನ್ನು ಕಡಿಮೆ ಮಾಡಿ.",
        "high": "{ward} ಆರೋಗ್ಯ ಎಚ್ಚರಿಕೆ: AQI {aqi} ({cat}). ಹೊರಗೆ ಹೋಗುವಾಗ N95 ಮಾಸ್ಕ್ ಧರಿಸಿ.",
        "severe": "{ward} ತೀವ್ರ ವಾಯು ಮಾಲಿನ್ಯ ತುರ್ತುಸ್ಥಿತಿ (AQI {aqi}). ಒಳಾಂಗಣದಲ್ಲಿರಿ ಮತ್ತು N95 ಮಾಸ್ಕ್ ಬಳಸಿ.",
    },
    "mr": {
        "low": "{ward} मध्ये हवेची गुणवत्ता {cat} (AQI {aqi}) आहे. नेहमीचे बाहेरचे उपक्रम सुरक्षित आहेत.",
        "moderate": "{ward} मध्ये हवेची गुणवत्ता {cat} (AQI {aqi}) आहे. मुले आणि ज्येष्ठांनी जास्त वेळ बाहेर कष्टाची कामे टाळावीत.",
        "high": "{ward} आरोग्य सूचना: AQI {aqi} ({cat}) आहे. बाहेर जाताना N95 मास्क वापरा आणि रस्त्यालगत व्यायाम टाळा.",
        "severe": "{ward} मध्ये गंभीर हवा प्रदूषण आणीबाणी (AQI {aqi}). घरातच राहा आणि बाहेर पडताना N95 मास्क वापरा.",
    },
}


class LLMProvider:
    """Abstracted LLM provider with Gemini API support and strict guardrail fallback."""

    def generate_advisory(
        self, ward_name: str, aqi: int, aqi_category: str, risk_level: str, lang: str
    ) -> tuple[str, str]:
        lang_code = lang if lang in TEMPLATES else "en"
        fallback_text = TEMPLATES[lang_code][risk_level].format(
            ward=ward_name, aqi=aqi, cat=aqi_category
        )
        settings = get_settings()
        if settings.AIR_DEMO_MODE or not settings.GEMINI_API_KEY:
            return fallback_text, "template_fallback"

        prompt = (
            f"You are a public health air-quality communicator. Write a concise 2-sentence advisory in "
            f"{SUPPORTED_LANGUAGES[lang_code]} for {ward_name} where CPCB AQI is {aqi} ({aqi_category}, risk={risk_level}). "
            f"Do NOT give medical diagnoses. Stick strictly to protective actions (masks, indoor stay, sensitive groups)."
        )
        try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{settings.GEMINI_MODEL}:generateContent"
            resp = httpx.post(
                url,
                params={"key": settings.GEMINI_API_KEY},
                json={"contents": [{"parts": [{"text": prompt}]}]},
                timeout=8.0,
            )
            resp.raise_for_status()
            text = resp.json()["candidates"][0]["content"]["parts"][0]["text"].strip()
            return text, "llm_gemini"
        except Exception:
            return fallback_text, "template_fallback"


def build_channel_payloads(ward_name: str, aqi: int, risk_level: str, advisory_text: str, lang: str) -> Dict[str, Any]:
    sms_text = f"[AirSense] {ward_name} AQI:{aqi} ({risk_level.upper()}). {advisory_text}"[:160]
    return {
        "sms": {"chars": len(sms_text), "body": sms_text},
        "whatsapp": {
            "template_name": "airsense_ward_alert_v1",
            "language": lang,
            "header": f"AirSense Alert: {ward_name} (AQI {aqi})",
            "body": advisory_text,
            "quick_replies": ["View 72h Forecast", "Nearest Clean Zone"],
        },
        "ivr": {
            "voice_lang": lang,
            "dtmf_menu": "Press 1 for 24h forecast, Press 2 for nearby health clinics, Press 9 to repeat.",
            "ssml_script": f"<speak>{advisory_text}</speak>",
        },
    }

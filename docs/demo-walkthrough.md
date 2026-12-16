# AirSense India — 3-Minute Demo Walkthrough

1. **0:00 – 0:45 | Spike Detected on Live Map (`/`)**
   - Open `http://localhost:3000`. Select **Delhi** (note the clear `DEMO MODE · Synthetic Data` badge).
   - Click **Anand Vihar** ward on the map to open the Ward Intelligence side panel. Point out the Severe/Very Poor CPCB AQI badge, Population Risk Score, and toggle the **1km Heatmap** + **+24h** horizon slider.

2. **0:45 – 1:25 | Source Attribution & "Why" Panel (`/`)**
   - Expand **"Why this attribution?"** in the side panel to show the 6-category breakdown (Vehicular, Construction Dust, Industrial, Biomass Burning) and wind-vector alignment explanation.

3. **1:25 – 2:10 | Enforcement Action & PDF Evidence (`/enforcement` & `/assistant`)**
   - Sign in at `/login` using **Demo: Enforcement Officer** (`officer@airsense.in`).
   - Open `/enforcement`, click **Optimize Inspector Route (TSP)**, update a task status to `Assigned`, and click **Evidence PDF** to download the audit-ready inspection pack.
   - Visit `/assistant` and ask *"Which 5 wards need action tomorrow and why?"* to show tool-grounded multi-agent reasoning.

4. **2:10 – 3:00 | Multilingual Citizen Alert & Multi-City (`/citizen` & `/compare`)**
   - Open `/citizen` (no login required). Switch language to **हिन्दी (Hindi)** or **தமிழ் (Tamil)**, toggle **Public Kiosk Display**, and inspect the SMS/WhatsApp/IVR payloads.
   - Open `/compare` to show Difference-in-Differences intervention impact across Delhi, Mumbai, Kolkata, Bengaluru, and Chennai.

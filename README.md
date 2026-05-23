# Sahayata Report: AI-Powered Welfare Transparency System

Sahayata Report is a final-year major project that improves transparency in government welfare schemes by generating clear **Decision Receipts** for applicants.

Instead of only showing **Approved / Rejected**, the system explains **why** a decision was made using rule-based eligibility checks and explainable AI concepts.

---

## 🚀 Problem Statement

Traditional welfare systems face major challenges:

- Applicants receive only a binary result (Approved/Rejected)
- No clear reason is provided for rejection
- Citizens repeatedly submit incorrect applications
- Lack of transparency reduces trust and increases dependency on intermediaries

---

## ✅ Solution Overview

Sahayata Report acts as a transparency middleware layer:

- Officers select a welfare scheme through a portal
- Applicant details are entered via a simple form (no CSV required)
- The system checks eligibility using predefined rules and ML support
- A PDF Decision Receipt is generated explaining the outcome

---

## ✨ Key Features

- Multi-scheme welfare eligibility checking  
- Telugu + English explanation of rejection reasons  
- Dynamic form fields based on selected scheme  
- Decision Receipt PDF generation  
- Mobile-friendly and desktop-friendly portal UI  
- Future-scope schemes displayed as “Coming Soon”  

---

## 🏗️ System Architecture

**Frontend Portal (HTML/CSS/JS)**  
→ Officer selects scheme + enters applicant details  

**FastAPI Backend**  
→ Eligibility logic + optional ML inference  

**Receipt Generator (ReportLab)**  
→ Generates Decision Receipt PDF  

---

## ⚙️ Technology Stack

| Layer              | Technology Used |
|-------------------|----------------|
| Language          | Python 3.8+     |
| Backend API       | FastAPI         |
| Frontend UI       | HTML, CSS, JavaScript |
| PDF Generator     | ReportLab       |
| ML Model Support  | Scikit-learn (optional) |
| Explainability    | Rule-based + Future SHAP Integration |

---

## 📂 Project Structure

SahayathaReport/
│
├── backend/
│ ├── main.py # FastAPI backend logic
│ ├── eligibility_model.pkl # Optional ML model
│ ├── requirements.txt # Dependencies
│
├── frontend/
│ ├── index.html # Main portal page
│ ├── script.js # Scheme + form logic
│ ├── style.css # Responsive UI design
│
└── README.md


---

## 🔧 Installation and Setup

### 1. Clone Repository

```bash
git clone https://github.com/yourusername/SahayathaReport.git
cd SahayathaReport

### 2.backend setup
cd backend
python -m venv venv
venv\Scripts\activate    # Windows
##Install dependencies:
pip install -r requirements.txt
##Run FastAPI server:
uvicorn main:app --reload
##Backend will start at:
http://127.0.0.1:8000
##3. Run Frontend

Open this file in browser:

frontend/index.html

#📌 Usage Workflow
Officer opens portal
Selects welfare scheme by clicking scheme icon
Form fields appear dynamically
Officer enters applicant details
System shows Approved / Rejected with explanation
PDF Decision Receipt can be downloaded
#🔮 Future Scope
The system can be extended to support:
More government welfare schemes
Full SHAP-based explainability integration
Officer authentication and applicant history
Deployment on government cloud infrastructure
Mobile app integration
from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
import datetime
import joblib
import pandas as pd
import os
import tempfile
from bson import ObjectId
from bson.errors import InvalidId
# Import your helper files
from database import users_col, applications_col
from auth import hash_password, verify_password, create_token, get_current_user
from shap_utils import generate_shap_plot
from pdf_utils import create_pdf

app = FastAPI(title="Sahayata Report Major Project Backend")

SHAP_DIR = os.path.join(tempfile.gettempdir(), "sahayata_shap")
os.makedirs(SHAP_DIR, exist_ok=True)
app.mount("/shap-images", StaticFiles(directory=SHAP_DIR), name="shap_images")

# Improved CORS Configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load Model - Ensure eligibility_model.pkl exists!
try:
    model = joblib.load("eligibility_model.pkl")
except:
    model = None
    print("Warning: eligibility_model.pkl not found. Run train_model.py first.")

class RegisterModel(BaseModel):
    username: str
    password: str

class LoginModel(BaseModel):
    username: str
    password: str

class ApplicantForm(BaseModel):
    name: str
    scheme: str
    income: float = 0
    attendance: float = 0
    marks: float = 0
    age: int = 0
    land_document_present: int = 0
    medical_certificate_present: int = 0

# Scheme Rules
SCHEME_RULES = {
    "Scholarship": lambda d: (
        (["Income exceeds limit"] if d.income >= 200000 else [])
        + (["Attendance is low"] if d.attendance < 75 else [])
        + (["Marks are low"] if d.marks < 50 else [])
    ),
    "Raithu_Bandhu": lambda d: ["No land docs"] if d.land_document_present != 1 else [],
    "Aasara_Pension": lambda d: ["Age too low"] if d.age < 60 else [],
    "Arogya_Sri": lambda d: ["No medical certificate"] if d.medical_certificate_present != 1 else []
}

# Main scheme portals shown when an applicant is approved.
SCHEME_APPLICATION_LINKS = {
    "Scholarship": "https://telanganaepass.cgg.gov.in/",
    "Raithu_Bandhu": "https://rythubharosa.telangana.gov.in/",
    "Aasara_Pension": "https://www.cheyutha.telangana.gov.in/SSPTG/userinterface/portal/loginpage.aspx",
    "Arogya_Sri": "https://rajivaarogyasri.telangana.gov.in/ASRI2.0/",
}

@app.get("/")
def root():
    return {"status": "Sahayata Backend Running Successfully"}

@app.post("/register")
async def register(user: RegisterModel):
    if users_col.find_one({"username": user.username}):
        raise HTTPException(status_code=400, detail="User already exists")
    users_col.insert_one({
        "username": user.username,
        "password": hash_password(user.password),
        "created_at": str(datetime.datetime.now())
    })
    return {"message": "Officer Registered Successfully"}

@app.post("/login")
async def login(data: LoginModel):
    user = users_col.find_one({"username": data.username})
    if not user or not verify_password(data.password, user["password"]):
        raise HTTPException(status_code=401, detail="Invalid Credentials")
    token = create_token({"sub": user["username"]})
    return {"access_token": token, "token_type": "bearer"}

FEATURE_NAMES = [
    "income",
    "attendance",
    "marks",
    "age",
    "land_document_present",
    "medical_certificate_present"
]

@app.post("/predict-form")
async def predict_form(data: ApplicantForm, user=Depends(get_current_user)):

    if model is None:
        raise HTTPException(status_code=500, detail="ML Model not loaded")

    try:
        input_df = pd.DataFrame([{
            "income": data.income,
            "attendance": data.attendance,
            "marks": data.marks,
            "age": data.age,
            "land_document_present": data.land_document_present,
            "medical_certificate_present": data.medical_certificate_present
        }])

        # Check scheme rules FIRST
        reasons = SCHEME_RULES.get(data.scheme, lambda d: [])(data)

        if reasons:
            decision = "Rejected"
            probability = 0.0
            reason_text = "; ".join(reasons)
        else:
            prediction = model.predict(input_df)[0]
            probability = model.predict_proba(input_df)[0][1]
            decision = "Approved" if prediction == 1 else "Rejected"
            reason_text = "Eligible as per AI model evaluation"

        # Try SHAP safely
        try:
            shap_img = generate_shap_plot(
                model,
                input_df.iloc[0],
                FEATURE_NAMES,
                data.scheme
            )
        except Exception as shap_error:
            print("SHAP error:", shap_error)
            shap_img = None

        record = {
            "name": data.name,
            "scheme": data.scheme,
            "decision": decision,
            "confidence": round(float(probability) * 100, 2),
            "reason": reason_text,
            "next_step_link": SCHEME_APPLICATION_LINKS.get(data.scheme) if decision == "Approved" else None,
            "income": data.income,
            "attendance": data.attendance,
            "marks": data.marks,
            "age": data.age,
            "land_document_present": data.land_document_present,
            "medical_certificate_present": data.medical_certificate_present,
            "officer": user["username"],
            "shap_image": shap_img,
            "timestamp": str(datetime.datetime.now())
        }

        inserted = applications_col.insert_one(record)
        record["_id"] = str(inserted.inserted_id)

        return {
            "application_id": record["_id"],
            "result": record,
            "name": record["name"],
            "decision": record["decision"],
            "reason": record["reason"],
            "confidence": record["confidence"],
            "next_step_link": record.get("next_step_link"),
            "shap_url": f"/shap-images/{os.path.basename(shap_img)}" if shap_img else None
        }

    except Exception as e:
        print("Prediction error:", str(e))
        raise HTTPException(status_code=500, detail="Prediction failed")

@app.get("/receipt/{app_id}")
async def download_receipt(app_id: str, user=Depends(get_current_user)):
    try:
        object_id = ObjectId(app_id)
    except InvalidId:
        raise HTTPException(status_code=400, detail="Invalid application id")

    record = applications_col.find_one({"_id": object_id})

    if not record:
        raise HTTPException(status_code=404, detail="Record not found")

    shap_img = record.get("shap_image")

    pdf_file = create_pdf(record, shap_img)

    return StreamingResponse(
        pdf_file,
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=receipt.pdf"}
    )
@app.get("/history")
async def history(user=Depends(get_current_user)):
    apps = list(
        applications_col.find({"officer": user["username"]}).sort("_id", -1)
    )
    for app in apps:
        app["_id"] = str(app["_id"])
    return {"applications": apps}

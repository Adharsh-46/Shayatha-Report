from pymongo import MongoClient

# Use the database name from your project structure
MONGO_URL = "mongodb://localhost:27017"
client = MongoClient(MONGO_URL)
db = client["sahayata_report"]

# Collections
users_col = db["users"]
applications_col = db["applications"]
appeals_col = db["appeals"]
audit_col = db["audit_logs"]
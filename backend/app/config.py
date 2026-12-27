import os
from datetime import timedelta
from dotenv import load_dotenv

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
ROOT_DIR = os.path.abspath(os.path.join(BASE_DIR, ".."))
load_dotenv(os.path.join(ROOT_DIR, ".env"))
load_dotenv(os.path.join(BASE_DIR, ".env"))


class Config:
    SECRET_KEY = os.getenv("SECRET_KEY", "dev-campus-network-secret-key-change-me")
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "dev-campus-network-jwt-secret-change-me")
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(hours=12)

    INSTANCE_DIR = os.path.join(BASE_DIR, "instance")
    os.makedirs(INSTANCE_DIR, exist_ok=True)
    default_db_path = os.path.join(INSTANCE_DIR, "campus_network.db").replace("\\", "/")
    SQLALCHEMY_DATABASE_URI = os.getenv("DATABASE_URL", f"sqlite:///{default_db_path}")
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    CORS_ORIGINS = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
        ).split(",")
        if origin.strip()
    ]

    MONITORING_MODE = os.getenv("MONITORING_MODE", "simulation").lower()
    MONITORING_INTERVAL_SECONDS = max(3, int(os.getenv("MONITORING_INTERVAL_SECONDS", "10")))

    DEFAULT_ADMIN_USERNAME = os.getenv("DEFAULT_ADMIN_USERNAME", "admin")
    DEFAULT_ADMIN_EMAIL = os.getenv("DEFAULT_ADMIN_EMAIL", "admin@campus.edu")
    DEFAULT_ADMIN_PASSWORD = os.getenv("DEFAULT_ADMIN_PASSWORD", "Admin@123")

    SNMP_COMMUNITY = os.getenv("SNMP_COMMUNITY", "public")
    SNMP_VERSION = os.getenv("SNMP_VERSION", "2c")
    SNMP_PORT = int(os.getenv("SNMP_PORT", "161"))
    SNMP_TIMEOUT = float(os.getenv("SNMP_TIMEOUT", "2"))

    AUTHORIZED_DISCOVERY_SUBNET = os.getenv("AUTHORIZED_DISCOVERY_SUBNET", "").strip()

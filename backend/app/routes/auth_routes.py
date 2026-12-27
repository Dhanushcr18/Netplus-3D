from flask import Blueprint, jsonify, request
from app.models import db, utcnow, Admin
from app.utils.security import create_access_token, token_required

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


@auth_bp.post("/login")
def login():
    data = request.get_json(silent=True) or {}
    username = (data.get("username") or "").strip()
    password = data.get("password") or ""
    if not username or not password:
        return jsonify({"error": "Username and password are required"}), 400

    admin = Admin.query.filter(
        (Admin.username == username) | (Admin.email == username)
    ).first()
    if not admin or not admin.check_password(password):
        return jsonify({"error": "Invalid username or password"}), 401

    admin.last_login_at = utcnow()
    db.session.commit()
    token = create_access_token(admin)
    return jsonify({
        "access_token": token,
        "token_type": "Bearer",
        "admin": admin.to_dict(),
    }), 200


@auth_bp.get("/me")
@token_required
def get_me():
    return jsonify({"admin": request.current_admin.to_dict()}), 200


@auth_bp.post("/change-password")
@token_required
def change_password():
    data = request.get_json(silent=True) or {}
    current_pw = data.get("current_password") or ""
    new_pw = data.get("new_password") or ""
    if not current_pw or len(new_pw) < 6:
        return jsonify({"error": "Current password and a new password (min 6 chars) are required"}), 400
    admin = request.current_admin
    if not admin.check_password(current_pw):
        return jsonify({"error": "Current password is incorrect"}), 401
    admin.set_password(new_pw)
    db.session.commit()
    return jsonify({"message": "Password updated successfully"}), 200

import ipaddress
import re
from functools import wraps
from datetime import datetime, timezone
import jwt
from flask import current_app, jsonify, request
from app.models import Admin


def create_access_token(admin: Admin) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(admin.id),
        "username": admin.username,
        "role": admin.role,
        "iat": now,
        "exp": now + current_app.config["JWT_ACCESS_TOKEN_EXPIRES"],
    }
    return jwt.encode(payload, current_app.config["JWT_SECRET_KEY"], algorithm="HS256")


def token_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        auth_header = request.headers.get("Authorization", "")
        token = None
        if auth_header.startswith("Bearer "):
            token = auth_header.split(" ", 1)[1].strip()
        if not token:
            return jsonify({"error": "Authentication required", "code": "AUTH_REQUIRED"}), 401
        try:
            payload = jwt.decode(
                token, current_app.config["JWT_SECRET_KEY"], algorithms=["HS256"]
            )
            admin = Admin.query.get(int(payload["sub"]))
            if not admin:
                return jsonify({"error": "Invalid user session", "code": "INVALID_USER"}), 401
            request.current_admin = admin
        except jwt.ExpiredSignatureError:
            return jsonify({"error": "Token has expired", "code": "TOKEN_EXPIRED"}), 401
        except (jwt.InvalidTokenError, ValueError, KeyError):
            return jsonify({"error": "Invalid authentication token", "code": "INVALID_TOKEN"}), 401
        return f(*args, **kwargs)

    return decorated


def is_valid_ip(value: str) -> bool:
    try:
        ipaddress.ip_address(value.strip())
        return True
    except ValueError:
        return False


def is_valid_mac(value: str | None) -> bool:
    if not value:
        return True
    pattern = r"^([0-9A-Fa-f]{2}[:-]){5}([0-9A-Fa-f]{2})$"
    return bool(re.match(pattern, value.strip()))


def calculate_subnet(ip_str: str, cidr_prefix: int) -> dict:
    network = ipaddress.ip_network(f"{ip_str.strip()}/{cidr_prefix}", strict=False)
    total_addresses = network.num_addresses
    if network.version == 4:
        if cidr_prefix == 32:
            usable_hosts = 1
            first_usable = str(network.network_address)
            last_usable = str(network.network_address)
        elif cidr_prefix == 31:
            usable_hosts = 2
            first_usable = str(network.network_address)
            last_usable = str(network.broadcast_address)
        else:
            usable_hosts = max(0, total_addresses - 2)
            first_usable = str(network.network_address + 1)
            last_usable = str(network.broadcast_address - 1)
        return {
            "ip_version": 4,
            "cidr": str(network),
            "cidr_prefix": network.prefixlen,
            "network_address": str(network.network_address),
            "broadcast_address": str(network.broadcast_address),
            "subnet_mask": str(network.netmask),
            "wildcard_mask": str(network.hostmask),
            "total_addresses": total_addresses,
            "usable_hosts": usable_hosts,
            "first_usable": first_usable,
            "last_usable": last_usable,
            "is_private": network.is_private,
        }
    return {
        "ip_version": 6,
        "cidr": str(network),
        "cidr_prefix": network.prefixlen,
        "network_address": str(network.network_address),
        "broadcast_address": str(network.broadcast_address),
        "subnet_mask": str(network.netmask),
        "wildcard_mask": str(network.hostmask),
        "total_addresses": total_addresses,
        "usable_hosts": total_addresses,
        "first_usable": str(network.network_address),
        "last_usable": str(network.broadcast_address),
        "is_private": network.is_private,
    }

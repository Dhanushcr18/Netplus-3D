import logging
from flask import Flask, jsonify
from flask_cors import CORS
from flask_socketio import SocketIO

from app.config import Config
from app.models import db
from app.monitoring.engine import MonitoringEngine
from app.routes.auth_routes import auth_bp
from app.routes.dashboard_routes import dashboard_bp
from app.routes.device_routes import devices_bp
from app.routes.topology_routes import topology_bp
from app.routes.network_routes import network_bp
from app.utils.seed import seed_database

socketio = SocketIO(cors_allowed_origins="*", async_mode="threading")


def create_app(start_monitor: bool = True) -> Flask:
    app = Flask(__name__)
    app.config.from_object(Config)

    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    )

    CORS(app, resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}}, supports_credentials=True)
    db.init_app(app)
    socketio.init_app(app, cors_allowed_origins=app.config["CORS_ORIGINS"])

    app.register_blueprint(auth_bp)
    app.register_blueprint(dashboard_bp)
    app.register_blueprint(devices_bp)
    app.register_blueprint(topology_bp)
    app.register_blueprint(network_bp)

    @app.route("/")
    def index():
        return jsonify({"status": "ok", "service": "netpulse-3d-backend"}), 200

    @app.errorhandler(404)
    def not_found(_err):
        return jsonify({"error": "Resource not found"}), 404

    @app.errorhandler(500)
    def internal_error(_err):
        db.session.rollback()
        return jsonify({"error": "Internal server error"}), 500

    with app.app_context():
        db.create_all()
        seed_database()

    engine = MonitoringEngine(app, socketio)
    app.extensions["monitoring_engine"] = engine
    if start_monitor:
        engine.start()

    return app

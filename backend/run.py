import os
from app import create_app, socketio

app = create_app(start_monitor=True)

if __name__ == "__main__":
    host = os.getenv("FLASK_HOST", "0.0.0.0")
    port = int(os.getenv("PORT", os.getenv("FLASK_PORT", "5000")))
    socketio.run(app, host=host, port=port, debug=False, allow_unsafe_werkzeug=True)

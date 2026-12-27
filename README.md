# NetPulse — Smart Campus Network Management System

A full-stack campus network monitoring, 3D visualization, and administration platform built for Computer Networks demonstrations and local host monitoring.

## Overview

NetPulse combines a **Flask + Socket.IO + SQLite** backend with a **React + TypeScript + Vite** frontend to provide real-time device monitoring, interactive 2D and 3D network topology views, IPv4/subnet management, traffic analytics, automated alerting, PDF/CSV reporting, and interactive Computer Networks lab tools.

---

## Features

### Monitoring
- **Overview Dashboard (`/`)** — Live KPI cards, upload/download traffic graphs, device status distribution, latency history, top bandwidth consumers, recent alerts, health score, and real-time Socket.IO updates.
- **3D Network Twin (`/3d-network`)** — Interactive 3D campus topology built with Three.js, React Three Fiber, and Drei.
- **Traffic Analytics (`/traffic`)** — Time-filtered charts (`5m`, `1h`, `24h`, `7d`), per-device breakdown, utilization %, packet counters, and real local host interface statistics via `psutil`.
- **Alerts (`/alerts`)** — Deduplicated alerts for outages, high latency, packet loss, and congestion with acknowledge and resolve workflows.

### Infrastructure
- **Device Management (`/devices`, `/devices/:id`)** — Full CRUD for routers, switches, servers, access points, desktops, laptops, printers, and other devices; search/filter; per-device connectivity & traffic history; on-demand ICMP ping.
- **Network Topology (`/topology`)** — Drag-and-drop campus hierarchy using React Flow with add/delete nodes, connect edges, status-colored links, and layout persistence.
- **Routers & Servers (`/routers-servers`)** — Dedicated infrastructure health view showing latency, packet loss, and CPU/memory metrics when exposed.
- **IP Management (`/ip-management`)** — IPv4 inventory, duplicate IP conflict detection, subnet utilization cards, and a CIDR subnet calculator powered by Python's `ipaddress` module.

### Computer Networks Labs
- **Routing Lab (`/routing-lab`)** — Interactive routing visualization and path analysis.
- **TCP & UDP Lab (`/tcp-udp-lab`)** — Real local loopback (`127.0.0.1`) TCP vs. UDP benchmark comparing delivery rate, packet loss, elapsed time, header overhead, and connection-oriented vs. connectionless behavior.
- **Congestion & Wi-Fi (`/congestion`)** — Congestion and wireless signal/performance exploration.

### System & Administration
- **Reports (`/reports`)** — Date-filtered availability and performance reports exported in **JSON**, **CSV**, or **PDF** (`reportlab`).
- **Settings (`/settings`)** — Configure monitoring mode (`simulation` vs `live`), polling interval, alert thresholds, optional SNMP settings, authorized discovery subnet, campus name, and retention hours.
- **Clean Navigation & Theme** — Grouped sidebar navigation (`Monitoring`, `Infrastructure`, `Labs`, `System`), dynamic topbar breadcrumbs, `⌘K` / `Ctrl+K` quick device search, profile menu, and full dark/light mode support.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18, TypeScript, Vite 5, Tailwind CSS 3, React Router 6, Zustand, Axios, Socket.IO Client |
| **Visualization** | Three.js, `@react-three/fiber`, `@react-three/drei`, React Flow, Recharts, GSAP, Lucide Icons |
| **Backend** | Python 3.10+, Flask 3, Flask-CORS, Flask-SQLAlchemy, Flask-SocketIO, Eventlet, PyJWT, Werkzeug |
| **Database** | SQLite (auto-created on first launch) |
| **Telemetry & Reports** | `psutil`, ICMP Ping / Traceroute, `ipaddress`, `reportlab` (PDF), CSV |

---

## Project Structure

```text
smart-campus-network/
├── backend/
│   ├── app/
│   │   ├── models/          # 10 SQLAlchemy ORM models
│   │   ├── monitoring/      # Background MonitoringEngine (simulation + live)
│   │   ├── routes/          # Flask REST API blueprints (auth, dashboard, devices, network, topology)
│   │   ├── services/        # PDF & CSV report generation service
│   │   ├── utils/           # JWT security, subnet helpers, campus seed data
│   │   ├── config.py        # Environment-backed Flask configuration
│   │   └── __init__.py      # App factory & Socket.IO initialization
│   ├── instance/            # SQLite database (auto-created, gitignored)
│   ├── requirements.txt     # Python dependencies
│   └── run.py               # Entry point (listens on port 5000)
├── frontend/
│   ├── src/
│   │   ├── components/      # 3D scenes, logo, gauges, animated numbers
│   │   ├── context/         # AuthContext & ThemeContext (dark/light mode)
│   │   ├── hooks/           # Socket.IO monitoring hook
│   │   ├── layouts/         # Grouped sidebar + topbar DashboardLayout
│   │   ├── pages/           # 15 pages covering dashboard, 3D, infra, labs, admin
│   │   ├── services/        # Axios API client with JWT interceptor
│   │   ├── store/           # Zustand global network state store
│   │   ├── types/           # TypeScript interfaces
│   │   ├── utils/           # Formatting & routing helpers
│   │   ├── App.tsx          # Route definitions & ProtectedRoute wrapper
│   │   └── index.css        # Tailwind styles & component classes
│   ├── package.json
│   └── tailwind.config.js
├── .env.example             # Sample environment variables
├── .gitignore
├── start-backend.bat        # Windows helper to bootstrap venv and run backend
├── start-frontend.bat       # Windows helper to install packages and run frontend
└── README.md
```

---

## Quick Start

### Prerequisites
- **Python 3.10+**
- **Node.js 18+** and **npm**

### Option 1: Manual Start (Recommended)

#### 1. Start the Backend (Flask + Socket.IO + SQLite)

```powershell
cd smart-campus-network/backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe run.py
```

On macOS/Linux:

```bash
cd smart-campus-network/backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python run.py
```

The backend initializes the SQLite database, seeds 8 demo campus devices, starts the background `MonitoringEngine`, and listens on **`http://localhost:5000`**.

#### 2. Start the Frontend (React + Vite)

Open a second terminal:

```powershell
cd smart-campus-network/frontend
npm install
npm run dev
```

Open **`http://localhost:5173`** in your browser.

### Option 2: Windows Batch Scripts

Double-click or run from `smart-campus-network/`:
- `start-backend.bat` — creates `.venv` if missing, installs dependencies, and launches Flask.
- `start-frontend.bat` — installs `node_modules` if missing and launches Vite.

---

## Default Credentials

| Field | Value |
| --- | --- |
| **Username** | `admin` |
| **Email** | `admin@campus.edu` |
| **Password** | `Admin@123` |

> Change default credentials and set strong `SECRET_KEY` / `JWT_SECRET_KEY` values in `.env` before any non-local deployment.

---

## Environment Configuration

Copy `.env.example` to `.env` to customize settings:

```env
FLASK_ENV=development
SECRET_KEY=change-this-to-a-long-random-secret-key
JWT_SECRET_KEY=change-this-to-a-long-random-jwt-secret
DATABASE_URL=sqlite:///campus_network.db

# Monitoring mode: simulation (default) or live
MONITORING_MODE=simulation
MONITORING_INTERVAL_SECONDS=10

# CORS origins (comma-separated)
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173

# Optional authorized subnet for controlled discovery (blank disables discovery)
AUTHORIZED_DISCOVERY_SUBNET=

# Frontend API endpoints
VITE_API_BASE_URL=http://localhost:5000/api
VITE_SOCKET_URL=http://localhost:5000
```

---

## Monitoring Modes

- **Simulation Mode (default)** — Generates realistic telemetry (latency, packet loss, upload/download traffic, and status transitions) for the seeded campus devices so the platform can be demonstrated without special hardware or network privileges.
- **Live Mode** — Uses `psutil` to read local host network interfaces and performs real ICMP pings against configured device IPs (plus optional read-only SNMP when installed). Switch modes anytime from **Settings** or via `MONITORING_MODE`.

---

## Seeded Sample Campus Network

| Device | IP Address | Type |
| --- | --- | --- |
| Main Gateway | `192.168.1.1` | Router |
| Main Router | `192.168.1.2` | Router |
| Computer Lab Switch | `192.168.1.3` | Switch |
| Library Access Point | `192.168.1.4` | Access Point |
| Administration Server | `192.168.1.10` | Server |
| Computer Lab PC 1 | `192.168.1.101` | Desktop |
| Computer Lab PC 2 | `192.168.1.102` | Desktop |
| Library PC | `192.168.1.103` | Desktop |

---

## Database Models (SQLAlchemy)

1. `Admin` — Authenticated dashboard administrator accounts
2. `Device` — Managed campus network devices and metadata
3. `IPAddress` — IPv4/CIDR inventory and device assignments
4. `NetworkInterface` — Interface details per device
5. `TrafficRecord` — Time-series upload/download, bytes, packets, and utilization
6. `MonitoringRecord` — Historical ping/latency/packet-loss telemetry
7. `NetworkAlert` — Alert lifecycle records (`active`, `acknowledged`, `resolved`)
8. `TopologyNode` — Saved canvas node positions and metadata
9. `TopologyConnection` — Links/edges between topology nodes
10. `SystemSettings` — Persisted key-value configuration

---

## REST API Reference

Most endpoints require a JWT Bearer token from `POST /api/auth/login`.

| Category | Method | Endpoint | Description |
| --- | --- | --- | --- |
| **Health** | `GET` | `/api/health` | Service health check |
| **Auth** | `POST` | `/api/auth/login` | Authenticate and receive JWT token |
| **Auth** | `GET` | `/api/auth/me` | Get current authenticated admin |
| **Dashboard** | `GET` | `/api/dashboard/stats` | Overview KPIs, health score, and summaries |
| **Devices** | `GET` / `POST` | `/api/devices` | List or create devices |
| **Devices** | `GET` / `PUT` / `DELETE` | `/api/devices/:id` | Retrieve, update, or delete a device |
| **Devices** | `POST` | `/api/devices/:id/ping` | Run on-demand ICMP ping |
| **Topology** | `GET` / `POST` | `/api/topology` | Fetch or persist topology layout |
| **Topology** | `POST` / `DELETE` | `/api/topology/nodes`, `/api/topology/nodes/:key` | Add or remove topology nodes |
| **Topology** | `POST` | `/api/topology/edges` | Connect topology edges |
| **Traffic** | `GET` | `/api/traffic?range=5m\|1h\|24h\|7d` | Traffic series, device breakdown, local interfaces |
| **IPAM** | `GET` / `POST` | `/api/ip-management` | List or add IP entries with duplicate detection |
| **IPAM** | `DELETE` | `/api/ip-management/:id` | Delete an IP entry |
| **IPAM** | `POST` | `/api/ip-management/subnet-calc` | Calculate CIDR network, broadcast, mask, usable hosts |
| **Alerts** | `GET` | `/api/alerts` | List alerts (filter by `severity`, `status`) |
| **Alerts** | `PUT` | `/api/alerts/:id/acknowledge` | Acknowledge an active alert |
| **Alerts** | `PUT` | `/api/alerts/:id/resolve` | Resolve an alert |
| **Reports** | `GET` | `/api/reports?format=json\|csv\|pdf` | Generate date-filtered network reports |
| **Settings** | `GET` / `PUT` | `/api/settings` | Read or update allowed system settings |
| **Monitoring** | `GET` / `POST` | `/api/monitoring/status`, `/api/monitoring/poll` | Engine status and manual poll trigger |
| **Monitoring** | `GET` | `/api/monitoring/interfaces` | Inspect host interfaces via `psutil` |
| **Diagnostics** | `POST` | `/api/diagnostics/tcp-udp` | Loopback TCP vs UDP benchmark |
| **Diagnostics** | `POST` | `/api/diagnostics/traceroute` | Layer-3 traceroute to a valid IP |
| **Diagnostics** | `POST` | `/api/diagnostics/discover` | Restricted subnet discovery (requires configured CIDR) |

---

## Security Notes

- Never commit `.env` files, real `SECRET_KEY` / `JWT_SECRET_KEY` values, SNMP community strings, or `backend/instance/*.db` files.
- Authorized subnet discovery is **disabled by default** and returns `403` until `authorized_discovery_subnet` is explicitly configured in Settings.
- All diagnostic endpoints validate IP addresses and cap scan/packet limits for safe local execution.

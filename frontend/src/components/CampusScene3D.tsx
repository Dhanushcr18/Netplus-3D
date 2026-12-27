import React, { Component, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Float, Grid, Html, Line, OrbitControls, Stars } from "@react-three/drei";
import * as THREE from "three";
import gsap from "gsap";
import { Pause, Play, RotateCcw, Wifi, X } from "lucide-react";
import { useNetworkStore, type TopologyEdgeData, type TopologyNodeData } from "../store/useNetworkStore";
import { formatDateTime, statusColorClass } from "../utils/format";

// Map 2D topology coordinates or logical campus role to balanced 3D spatial layout
const PRESET_POSITIONS: Record<string, [number, number, number]> = {
  "node-internet": [0, 3.6, -7.2],
  "node-gateway": [0, 2.0, -4.4],
  "node-router": [0, 1.0, -1.3],
  "node-lab-switch": [-5.2, 0.7, 1.8],
  "node-admin-server": [0, 1.15, 2.6],
  "node-lib-ap": [5.2, 1.35, 1.8],
  "node-lab-pc1": [-6.9, 0.55, 5.2],
  "node-lab-pc2": [-3.5, 0.55, 5.2],
  "node-lib-pc": [5.2, 0.55, 5.2],
};

function getNodePos3D(node: TopologyNodeData, idx: number): [number, number, number] {
  if (PRESET_POSITIONS[node.id]) return PRESET_POSITIONS[node.id];
  const x = (node.position.x - 420) / 70;
  const z = (node.position.y - 290) / 60;
  return [Number.isFinite(x) ? x : (idx - 4) * 2.2, 0.7, Number.isFinite(z) ? z : 4.2];
}

function statusHex(status?: string): string {
  const s = (status || "online").toLowerCase();
  if (s === "offline") return "#FF4D61";
  if (s === "warning") return "#FFB547";
  if (s === "unknown") return "#8B9BB4";
  return "#21D68B";
}

// Error boundary for environments without WebGL
class WebGLBoundary extends Component<{ children: React.ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full items-center justify-center rounded-xl border border-[#243754] bg-[#080D18] p-6 text-center text-sm text-[#8B9BB4]">
          3D WebGL context unavailable on this device. Switch to the 2D Topology view to inspect the campus network.
        </div>
      );
    }
    return this.props.children;
  }
}

function CampusZones({ showWireless }: { showWireless: boolean }) {
  const zones: Array<{ name: string; pos: [number, number, number]; size: [number, number]; color: string }> = [
    { name: "WAN EDGE", pos: [0, 0.02, -5.8], size: [6.2, 4.6], color: "#3185FF" },
    { name: "CORE / DATA CENTER", pos: [0, 0.02, 1.0], size: [5.4, 5.8], color: "#00D9FF" },
    { name: "COMPUTER LAB", pos: [-5.2, 0.02, 3.6], size: [5.8, 6.2], color: "#3185FF" },
    { name: showWireless ? "LIBRARY • WI-FI 6 ZONE" : "CENTRAL LIBRARY", pos: [5.2, 0.02, 3.6], size: [5.2, 6.2], color: "#21D68B" },
  ];

  return (
    <group>
      {/* Floating base slab */}
      <mesh position={[0, -0.35, 0.2]} receiveShadow>
        <boxGeometry args={[18.8, 0.55, 16.5]} />
        <meshStandardMaterial color="#0D1524" metalness={0.55} roughness={0.35} />
      </mesh>
      <mesh position={[0, -0.05, 0.2]}>
        <boxGeometry args={[19.0, 0.04, 16.7]} />
        <meshBasicMaterial color="#00D9FF" wireframe transparent opacity={0.14} />
      </mesh>

      {zones.map((z) => (
        <group key={z.name} position={z.pos}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
            <planeGeometry args={z.size} />
            <meshBasicMaterial color={z.color} transparent opacity={0.07} side={THREE.DoubleSide} />
          </mesh>
          <Line
            points={[
              [-z.size[0] / 2, 0.01, -z.size[1] / 2],
              [z.size[0] / 2, 0.01, -z.size[1] / 2],
              [z.size[0] / 2, 0.01, z.size[1] / 2],
              [-z.size[0] / 2, 0.01, z.size[1] / 2],
              [-z.size[0] / 2, 0.01, -z.size[1] / 2],
            ]}
            color={z.color}
            lineWidth={1}
            transparent
            opacity={0.45}
          />
          <Html position={[0, 0.05, z.size[1] / 2 - 0.35]} center distanceFactor={16} style={{ pointerEvents: "none" }}>
            <div className="whitespace-nowrap rounded bg-[#080D18]/80 px-2 py-0.5 font-mono text-[9px] font-semibold tracking-widest text-[#8B9BB4] border border-[#243754]/70">
              {z.name}
            </div>
          </Html>
        </group>
      ))}
    </group>
  );
}

function WifiWaves({ color, active, paused }: { color: string; active: boolean; paused: boolean }) {
  const r1 = useRef<THREE.Mesh>(null);
  const r2 = useRef<THREE.Mesh>(null);
  const r3 = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (!active || paused) return;
    const t = clock.getElapsedTime();
    [r1.current, r2.current, r3.current].forEach((mesh, i) => {
      if (!mesh) return;
      const phase = ((t * 0.65 + i * 0.33) % 1);
      const scale = 0.6 + phase * 3.8;
      mesh.scale.set(scale, scale, 1);
      const mat = mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = (1 - phase) * 0.42;
    });
  });

  if (!active) return null;
  return (
    <group rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.9, 0]}>
      {[r1, r2, r3].map((ref, idx) => (
        <mesh key={idx} ref={ref}>
          <ringGeometry args={[0.92, 1.0, 48]} />
          <meshBasicMaterial color={color} transparent opacity={0.3} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  );
}

function DeviceMesh({
  node,
  position,
  selected,
  highlighted,
  packetsPaused,
  showWireless,
  onSelect,
}: {
  node: TopologyNodeData;
  position: [number, number, number];
  selected: boolean;
  highlighted: boolean;
  packetsPaused: boolean;
  showWireless: boolean;
  onSelect: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  const groupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const ledColor = statusHex(node.data.status);
  const nodeType = (node.data.nodeType || "").toLowerCase();

  useEffect(() => {
    document.body.style.cursor = hovered ? "pointer" : "auto";
    return () => {
      document.body.style.cursor = "auto";
    };
  }, [hovered]);

  useFrame(({ clock }) => {
    if (groupRef.current) {
      const targetScale = selected ? 1.18 : hovered ? 1.12 : 1.0;
      groupRef.current.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.12);
    }
    if (ringRef.current && !packetsPaused) {
      ringRef.current.rotation.z = clock.getElapsedTime() * 0.9;
      ringRef.current.rotation.x = Math.PI / 2 + Math.sin(clock.getElapsedTime() * 0.6) * 0.25;
    }
  });

  const baseColor = selected || highlighted ? "#00D9FF" : hovered ? "#3185FF" : "#1B2A42";

  return (
    <group position={position}>
      <group
        ref={groupRef}
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
        }}
        onPointerOut={() => setHovered(false)}
      >
        {nodeType.includes("internet") ? (
          <Float speed={1.8} rotationIntensity={0.2} floatIntensity={0.35}>
            <mesh>
              <icosahedronGeometry args={[0.92, 1]} />
              <meshStandardMaterial color="#0A2540" emissive="#3185FF" emissiveIntensity={0.6} wireframe />
            </mesh>
            <mesh>
              <sphereGeometry args={[0.55, 24, 24]} />
              <meshStandardMaterial color="#00D9FF" emissive="#00D9FF" emissiveIntensity={0.95} transparent opacity={0.8} />
            </mesh>
            <mesh ref={ringRef}>
              <torusGeometry args={[1.22, 0.03, 12, 48]} />
              <meshBasicMaterial color="#00D9FF" transparent opacity={0.7} />
            </mesh>
          </Float>
        ) : nodeType.includes("router") ? (
          <group>
            <mesh castShadow>
              <boxGeometry args={[1.45, 0.45, 1.05]} />
              <meshStandardMaterial color={baseColor} metalness={0.65} roughness={0.25} />
            </mesh>
            <mesh position={[0, 0.24, 0]}>
              <boxGeometry args={[1.42, 0.05, 1.02]} />
              <meshBasicMaterial color={highlighted ? "#00D9FF" : "#3185FF"} transparent opacity={0.65} />
            </mesh>
            {[-0.45, 0, 0.45].map((x) => (
              <mesh key={x} position={[x, 0.02, 0.54]}>
                <boxGeometry args={[0.16, 0.08, 0.05]} />
                <meshBasicMaterial color={ledColor} />
              </mesh>
            ))}
          </group>
        ) : nodeType.includes("switch") ? (
          <group>
            <mesh castShadow>
              <boxGeometry args={[1.9, 0.34, 0.95]} />
              <meshStandardMaterial color={baseColor} metalness={0.6} roughness={0.3} />
            </mesh>
            {[-0.7, -0.45, -0.2, 0.05, 0.3, 0.55].map((x, idx) => (
              <mesh key={idx} position={[x, 0, 0.49]}>
                <boxGeometry args={[0.12, 0.09, 0.04]} />
                <meshBasicMaterial color={idx % 2 === 0 ? ledColor : "#00D9FF"} />
              </mesh>
            ))}
          </group>
        ) : nodeType.includes("server") ? (
          <group>
            <mesh castShadow>
              <boxGeometry args={[1.05, 2.0, 1.05]} />
              <meshStandardMaterial color={baseColor} metalness={0.7} roughness={0.22} />
            </mesh>
            {[-0.6, -0.25, 0.1, 0.45, 0.78].map((y, i) => (
              <group key={i} position={[0, y, 0.54]}>
                <mesh>
                  <boxGeometry args={[0.82, 0.16, 0.04]} />
                  <meshStandardMaterial color="#0A1220" />
                </mesh>
                <mesh position={[0.3, 0, 0.03]}>
                  <boxGeometry args={[0.12, 0.06, 0.03]} />
                  <meshBasicMaterial color={i === 0 ? ledColor : "#00D9FF"} />
                </mesh>
              </group>
            ))}
          </group>
        ) : nodeType.includes("access") ? (
          <group>
            <mesh castShadow>
              <cylinderGeometry args={[0.62, 0.72, 0.24, 32]} />
              <meshStandardMaterial color={baseColor} metalness={0.5} roughness={0.25} />
            </mesh>
            <mesh position={[0, 0.14, 0]}>
              <cylinderGeometry args={[0.18, 0.18, 0.06, 20]} />
              <meshBasicMaterial color={ledColor} />
            </mesh>
            <WifiWaves color="#00D9FF" active={showWireless && node.data.status !== "offline"} paused={packetsPaused} />
          </group>
        ) : (
          <group>
            {/* Monitor */}
            <mesh position={[0, 0.35, 0]} castShadow>
              <boxGeometry args={[1.05, 0.68, 0.1]} />
              <meshStandardMaterial color={baseColor} metalness={0.55} roughness={0.28} />
            </mesh>
            <mesh position={[0, 0.35, 0.055]}>
              <planeGeometry args={[0.92, 0.55]} />
              <meshBasicMaterial color={node.data.status === "offline" ? "#3b1118" : node.data.status === "warning" ? "#45300b" : "#0b2a3d"} />
            </mesh>
            {/* Stand */}
            <mesh position={[0, -0.05, 0]}>
              <boxGeometry args={[0.18, 0.28, 0.12]} />
              <meshStandardMaterial color="#1A2940" />
            </mesh>
            <mesh position={[0, -0.2, 0]}>
              <boxGeometry args={[0.55, 0.06, 0.42]} />
              <meshStandardMaterial color={ledColor} emissive={ledColor} emissiveIntensity={0.4} />
            </mesh>
          </group>
        )}

        {/* Base status halo */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.28, 0]}>
          <ringGeometry args={[0.78, 0.92, 32]} />
          <meshBasicMaterial
            color={selected ? "#00D9FF" : highlighted ? "#FFB547" : ledColor}
            transparent
            opacity={selected || hovered || highlighted ? 0.85 : 0.3}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>

      {/* Crisp label badge */}
      <Html position={[0, nodeType.includes("server") ? 1.45 : nodeType.includes("internet") ? 1.55 : 0.95, 0]} center distanceFactor={15} style={{ pointerEvents: "none" }}>
        <div
          className={`flex flex-col items-center rounded-md border px-2 py-0.5 text-center backdrop-blur-md transition ${
            selected
              ? "border-[#00D9FF] bg-[#080D18]/95 text-[#00D9FF] shadow-lg shadow-[#00D9FF]/25"
              : "border-[#243754] bg-[#080D18]/80 text-[#F4F7FC]"
          }`}
        >
          <span className="flex items-center gap-1 whitespace-nowrap text-[10px] font-semibold">
            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: ledColor }} />
            {node.data.label}
          </span>
          {node.data.ipAddress && (
            <span className="font-mono text-[8.5px] text-[#8B9BB4]">{node.data.ipAddress}</span>
          )}
        </div>
      </Html>
    </group>
  );
}

function AnimatedConnection({
  edge,
  start,
  end,
  isHighlighted,
  paused,
  speedMultiplier = 1,
}: {
  edge: TopologyEdgeData;
  start: [number, number, number];
  end: [number, number, number];
  isHighlighted: boolean;
  paused: boolean;
  speedMultiplier?: number;
}) {
  const pkt1 = useRef<THREE.Mesh>(null);
  const pkt2 = useRef<THREE.Mesh>(null);

  const curve = useMemo(() => {
    const mid: [number, number, number] = [
      (start[0] + end[0]) / 2,
      Math.max(start[1], end[1]) + 0.45,
      (start[2] + end[2]) / 2,
    ];
    return new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(...start),
      new THREE.Vector3(...mid),
      new THREE.Vector3(...end)
    );
  }, [start, end]);

  const points = useMemo(() => curve.getPoints(24), [curve]);
  const st = (edge.data?.status || "online").toLowerCase();
  const color = isHighlighted ? "#00D9FF" : st === "offline" ? "#FF4D61" : st === "warning" ? "#FFB547" : "#21D68B";

  useFrame(({ clock }) => {
    if (paused || st === "offline") return;
    const t = clock.getElapsedTime() * (isHighlighted ? 0.85 : 0.42) * speedMultiplier;
    if (pkt1.current) {
      const p = curve.getPoint((t) % 1);
      pkt1.current.position.copy(p);
    }
    if (pkt2.current) {
      const p = curve.getPoint(1 - ((t + 0.5) % 1));
      pkt2.current.position.copy(p);
    }
  });

  return (
    <group>
      <Line
        points={points}
        color={color}
        lineWidth={isHighlighted ? 3.2 : st === "offline" ? 1.5 : 2}
        transparent
        opacity={isHighlighted ? 0.98 : 0.55}
      />
      {st !== "offline" && (
        <>
          <mesh ref={pkt1}>
            <sphereGeometry args={[isHighlighted ? 0.14 : 0.095, 12, 12]} />
            <meshBasicMaterial color={isHighlighted ? "#00D9FF" : "#3185FF"} />
          </mesh>
          <mesh ref={pkt2}>
            <sphereGeometry args={[isHighlighted ? 0.12 : 0.08, 12, 12]} />
            <meshBasicMaterial color={isHighlighted ? "#FFB547" : "#00D9FF"} />
          </mesh>
        </>
      )}
    </group>
  );
}

function CameraRig({
  targetPos,
  controlsRef,
  resetSignal,
}: {
  targetPos: [number, number, number] | null;
  controlsRef: React.RefObject<any>;
  resetSignal: number;
}) {
  const { camera } = useThree();

  useEffect(() => {
    if (!targetPos || !controlsRef.current) return;
    gsap.to(camera.position, {
      x: targetPos[0] + 4.5,
      y: targetPos[1] + 4.2,
      z: targetPos[2] + 6.5,
      duration: 1.0,
      ease: "power3.out",
    });
    gsap.to(controlsRef.current.target, {
      x: targetPos[0],
      y: targetPos[1],
      z: targetPos[2],
      duration: 1.0,
      ease: "power3.out",
      onUpdate: () => controlsRef.current?.update(),
    });
  }, [targetPos, camera, controlsRef]);

  useEffect(() => {
    if (resetSignal === 0 || !controlsRef.current) return;
    gsap.to(camera.position, { x: 0, y: 11.5, z: 16.5, duration: 1.0, ease: "power3.out" });
    gsap.to(controlsRef.current.target, {
      x: 0,
      y: 0.6,
      z: 0.5,
      duration: 1.0,
      ease: "power3.out",
      onUpdate: () => controlsRef.current?.update(),
    });
  }, [resetSignal, camera, controlsRef]);

  return null;
}

interface CampusScene3DProps {
  heightClass?: string;
  highlightedEdgeIds?: string[];
  highlightedNodeIds?: string[];
  showWireless?: boolean;
  compact?: boolean;
}

export default function CampusScene3D({
  heightClass = "h-[540px]",
  highlightedEdgeIds = [],
  highlightedNodeIds = [],
  showWireless = true,
  compact = false,
}: CampusScene3DProps) {
  const {
    topologyNodes,
    topologyEdges,
    devices,
    selectedNodeKey,
    setSelectedNodeKey,
    packetsPaused,
    togglePackets,
    reducedMotion,
  } = useNetworkStore();
  const controlsRef = useRef<any>(null);
  const [resetSignal, setResetSignal] = useState(0);
  const [wirelessOn, setWirelessOn] = useState(showWireless);

  const nodePositions = useMemo(() => {
    const map: Record<string, [number, number, number]> = {};
    topologyNodes.forEach((n, idx) => {
      map[n.id] = getNodePos3D(n, idx);
    });
    return map;
  }, [topologyNodes]);

  const selectedNode = topologyNodes.find((n) => n.id === selectedNodeKey) || null;
  const selectedDevice = selectedNode?.device_id
    ? devices.find((d) => d.id === selectedNode.device_id) || null
    : null;
  const cameraTarget = selectedNodeKey ? nodePositions[selectedNodeKey] || null : null;

  return (
    <div className={`relative w-full overflow-hidden rounded-xl border border-[#1E2E45] bg-[#080D18] ${heightClass}`}>
      <WebGLBoundary>
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ position: [0, compact ? 10.5 : 11.5, compact ? 15.5 : 16.5], fov: 44 }}
          onPointerMissed={() => setSelectedNodeKey(null)}
        >
          <color attach="background" args={["#080D18"]} />
          <fog attach="fog" args={["#080D18", 22, 48]} />
          <ambientLight intensity={0.65} />
          <directionalLight position={[10, 18, 12]} intensity={1.15} color="#E6F4FF" castShadow />
          <pointLight position={[0, 6, -4]} intensity={1.4} color="#00D9FF" />
          <pointLight position={[-7, 4, 4]} intensity={0.9} color="#3185FF" />

          {!reducedMotion && <Stars radius={45} depth={30} count={900} factor={2.5} fade speed={0.5} />}
          <Grid
            position={[0, -0.65, 0]}
            args={[40, 40]}
            cellColor="#142338"
            sectionColor="#1E3A5F"
            fadeDistance={34}
            infiniteGrid
          />

          <CampusZones showWireless={wirelessOn} />

          {/* Connections */}
          {topologyEdges.map((edge) => {
            const s = nodePositions[edge.source];
            const e = nodePositions[edge.target];
            if (!s || !e) return null;
            return (
              <AnimatedConnection
                key={edge.id}
                edge={edge}
                start={s}
                end={e}
                isHighlighted={highlightedEdgeIds.includes(edge.id)}
                paused={packetsPaused || reducedMotion}
              />
            );
          })}

          {/* Devices */}
          {topologyNodes.map((node) => (
            <DeviceMesh
              key={node.id}
              node={node}
              position={nodePositions[node.id]}
              selected={selectedNodeKey === node.id}
              highlighted={highlightedNodeIds.includes(node.id)}
              packetsPaused={packetsPaused || reducedMotion}
              showWireless={wirelessOn}
              onSelect={() => setSelectedNodeKey(node.id)}
            />
          ))}

          <OrbitControls
            ref={controlsRef}
            makeDefault
            enableDamping
            dampingFactor={0.06}
            maxPolarAngle={Math.PI / 2.08}
            minDistance={5}
            maxDistance={32}
          />
          <CameraRig targetPos={cameraTarget} controlsRef={controlsRef} resetSignal={resetSignal} />
        </Canvas>
      </WebGLBoundary>

      {/* Overlay Controls */}
      <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap items-center gap-2">
        <button
          onClick={togglePackets}
          className="pointer-events-auto inline-flex items-center gap-1.5 rounded-lg border border-[#243754] bg-[#101827]/85 px-2.5 py-1.5 text-[11px] font-medium text-[#F4F7FC] backdrop-blur hover:border-[#00D9FF]"
        >
          {packetsPaused ? <Play className="h-3.5 w-3.5 text-[#21D68B]" /> : <Pause className="h-3.5 w-3.5 text-[#00D9FF]" />}
          {packetsPaused ? "Resume Packets" : "Pause Packets"}
        </button>
        <button
          onClick={() => setWirelessOn((v) => !v)}
          className={`pointer-events-auto inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium backdrop-blur transition ${
            wirelessOn
              ? "border-[#00D9FF]/60 bg-[#00D9FF]/15 text-[#00D9FF]"
              : "border-[#243754] bg-[#101827]/85 text-[#8B9BB4]"
          }`}
        >
          <Wifi className="h-3.5 w-3.5" />
          Wi-Fi Waves
        </button>
        <button
          onClick={() => {
            setSelectedNodeKey(null);
            setResetSignal((s) => s + 1);
          }}
          className="pointer-events-auto inline-flex items-center gap-1.5 rounded-lg border border-[#243754] bg-[#101827]/85 px-2.5 py-1.5 text-[11px] font-medium text-[#F4F7FC] backdrop-blur hover:border-[#3185FF]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset Camera
        </button>
      </div>

      {/* Status Legend */}
      <div className="pointer-events-none absolute bottom-3 left-3 hidden items-center gap-3 rounded-lg border border-[#243754]/80 bg-[#080D18]/80 px-3 py-1.5 font-mono text-[10px] text-[#8B9BB4] backdrop-blur sm:flex">
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#21D68B]" /> Active</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#FFB547]" /> Warning</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#FF4D61]" /> Offline</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#00D9FF]" /> Packet / Route</span>
      </div>

      {/* Floating Inspector Panel on Click */}
      {selectedNode && (
        <div className="glass-panel absolute right-3 top-3 z-20 w-72 p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold text-[#F4F7FC]">{selectedNode.data.label}</h3>
              <p className="font-mono text-[11px] text-[#00D9FF]">
                {selectedDevice?.ip_address || selectedNode.data.ipAddress || "N/A"}
              </p>
            </div>
            <button onClick={() => setSelectedNodeKey(null)} className="text-[#8B9BB4] hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-2.5 flex items-center gap-2">
            <span className={`badge ${statusColorClass(selectedDevice?.status || selectedNode.data.status)}`}>
              {selectedDevice?.status || selectedNode.data.status}
            </span>
            <span className="badge border border-[#243754] bg-[#0D1524] text-[#8B9BB4]">
              {selectedDevice?.device_type || selectedNode.data.nodeType}
            </span>
          </div>
          <div className="mt-3 space-y-1.5 border-t border-[#243754] pt-2.5 text-xs">
            <div className="flex justify-between">
              <span className="text-[#8B9BB4]">MAC Address</span>
              <span className="font-mono text-[#F4F7FC]">{selectedDevice?.mac_address || "N/A"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#8B9BB4]">Latency</span>
              <span className="font-mono text-[#21D68B]">
                {selectedDevice?.last_latency_ms ?? selectedNode.data.latencyMs ?? "N/A"} ms
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#8B9BB4]">Packet Loss</span>
              <span className="font-mono text-[#F4F7FC]">
                {selectedDevice?.last_packet_loss !== null && selectedDevice?.last_packet_loss !== undefined
                  ? `${selectedDevice.last_packet_loss}%`
                  : "N/A"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#8B9BB4]">Last Seen</span>
              <span className="font-mono text-[11px] text-[#8B9BB4]">
                {formatDateTime(selectedDevice?.last_seen)}
              </span>
            </div>
          </div>
          <div className="mt-2.5 text-[10px] text-[#8B9BB4]">
            {selectedDevice?.is_simulated ? "Source: Simulated Campus Telemetry" : "Source: Live Probe"}
          </div>
        </div>
      )}
    </div>
  );
}

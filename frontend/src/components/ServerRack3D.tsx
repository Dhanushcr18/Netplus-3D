import React, { useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { Device } from "../types";

function BladeUnit({
  device,
  y,
  selected,
  onSelect,
}: {
  device: Device;
  y: number;
  selected: boolean;
  onSelect: () => void;
}) {
  const ledRef = useRef<THREE.MeshBasicMaterial>(null);
  const color =
    device.status === "offline"
      ? "#FF4D61"
      : device.status === "warning"
      ? "#FFB547"
      : "#21D68B";

  useFrame(({ clock }) => {
    if (ledRef.current) {
      ledRef.current.opacity = 0.55 + Math.sin(clock.getElapsedTime() * 4 + y) * 0.4;
    }
  });

  return (
    <group
      position={[0, y, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      <mesh castShadow>
        <boxGeometry args={[2.55, 0.56, 1.85]} />
        <meshStandardMaterial
          color={selected ? "#00D9FF" : "#152236"}
          emissive={selected ? "#3185FF" : "#000000"}
          emissiveIntensity={selected ? 0.35 : 0}
          metalness={0.7}
          roughness={0.28}
        />
      </mesh>
      {/* Front panel vents */}
      <mesh position={[-0.35, 0, 0.94]}>
        <boxGeometry args={[1.55, 0.36, 0.04]} />
        <meshStandardMaterial color="#0A111E" />
      </mesh>
      {/* Blinking LED */}
      <mesh position={[0.92, 0.08, 0.95]}>
        <boxGeometry args={[0.18, 0.09, 0.04]} />
        <meshBasicMaterial ref={ledRef} color={color} transparent opacity={0.9} />
      </mesh>
      <mesh position={[0.92, -0.08, 0.95]}>
        <boxGeometry args={[0.18, 0.07, 0.04]} />
        <meshBasicMaterial color="#00D9FF" />
      </mesh>
      <Html position={[1.75, 0, 0.6]} center distanceFactor={8} style={{ pointerEvents: "none" }}>
        <div
          className={`whitespace-nowrap rounded border px-1.5 py-0.5 font-mono text-[9px] ${
            selected
              ? "border-[#00D9FF] bg-[#080D18]/95 text-[#00D9FF]"
              : "border-[#243754] bg-[#080D18]/80 text-[#F4F7FC]"
          }`}
        >
          {device.name}
        </div>
      </Html>
    </group>
  );
}

export default function ServerRack3D({
  devices,
  selectedId,
  onSelect,
}: {
  devices: Device[];
  selectedId: number | null;
  onSelect: (d: Device) => void;
}) {
  return (
    <div className="h-[340px] w-full overflow-hidden rounded-xl border border-[#1E2E45] bg-[#080D18]">
      <Canvas camera={{ position: [3.8, 1.8, 5.2], fov: 40 }}>
        <color attach="background" args={["#080D18"]} />
        <ambientLight intensity={0.7} />
        <directionalLight position={[5, 8, 6]} intensity={1.2} color="#E6F4FF" />
        <pointLight position={[-3, 2, 4]} intensity={1.2} color="#00D9FF" />

        {/* Rack frame */}
        <mesh position={[0, 0, -0.08]}>
          <boxGeometry args={[2.82, Math.max(2.8, devices.length * 0.72 + 0.6), 2.05]} />
          <meshStandardMaterial color="#0D1524" wireframe transparent opacity={0.45} />
        </mesh>

        {devices.map((d, i) => {
          const startY = ((devices.length - 1) * 0.7) / 2;
          return (
            <BladeUnit
              key={d.id}
              device={d}
              y={startY - i * 0.7}
              selected={selectedId === d.id}
              onSelect={() => onSelect(d)}
            />
          );
        })}

        <OrbitControls enablePan={false} maxPolarAngle={Math.PI / 1.8} minDistance={3.5} maxDistance={10} />
      </Canvas>
    </div>
  );
}

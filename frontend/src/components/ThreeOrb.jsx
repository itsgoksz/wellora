import React, { useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Sphere, MeshDistortMaterial } from '@react-three/drei';
import { Capacitor } from '@capacitor/core';

function Orb() {
  const meshRef = useRef();

  useFrame((state, delta) => {
    if (meshRef.current) {
      meshRef.current.rotation.x += delta * 0.2;
      meshRef.current.rotation.y += delta * 0.25;
    }
  });

  return (
    <Sphere ref={meshRef} args={[1, 32, 32]} scale={1.4}>
      <MeshDistortMaterial
        color="#a78bfa"
        attach="material"
        distort={0.35}
        speed={1.5}
        roughness={0.25}
        metalness={0.6}
        emissive="#4c1d95"
        emissiveIntensity={0.4}
      />
    </Sphere>
  );
}

export default function ThreeOrb({ className = "w-full h-[400px]" }) {
  const [hasWebGlError, setHasWebGlError] = useState(false);
  const isNative = typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform && Capacitor.isNativePlatform();

  // If on native mobile WKWebView or WebGL dropped context, render fluid CSS biomorphic orb
  if (isNative || hasWebGlError) {
    return (
      <div className={`${className} flex items-center justify-center relative overflow-hidden pointer-events-none`}>
        <div className="relative w-64 h-64 flex items-center justify-center">
          <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-purple-600 via-indigo-500 to-cyan-400 blur-3xl opacity-75 animate-pulse" />
          <div className="relative w-48 h-48 rounded-full bg-gradient-to-br from-purple-500/80 via-indigo-500/60 to-purple-800/80 shadow-[inset_0_0_40px_rgba(255,255,255,0.4)] backdrop-blur-xl border border-white/20 animate-spin" style={{ animationDuration: '24s' }} />
        </div>
      </div>
    );
  }

  return (
    <div className={className}>
      <Canvas 
        camera={{ position: [0, 0, 4], fov: 45 }}
        gl={{ powerPreference: 'low-power', antialias: false, preserveDrawingBuffer: false }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            console.warn('[ThreeOrb] WebGL context lost — switching to CSS fallback');
            setHasWebGlError(true);
          });
        }}
      >
        <ambientLight intensity={0.7} />
        <directionalLight position={[10, 10, 5]} intensity={1.2} />
        <Orb />
      </Canvas>
    </div>
  );
}

import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import {
  ACESFilmicToneMapping, CanvasTexture, MathUtils, RepeatWrapping, SRGBColorSpace,
  TextureLoader, Vector3,
} from 'three';
import { bays, bayView, entry, overview } from './room-layout.js';

function texture(size, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  paint(canvas.getContext('2d'), size);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return map;
}

function stone() {
  const map = texture(512, (context, size) => {
    const pixels = context.createImageData(size, size);
    let seed = 147623;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const dust = (seed >>> 24) / 255;
        const mottling = Math.sin(x * 0.055 + y * 0.04) * Math.cos(y * 0.06) * 3;
        const grout = x < 2 || y < 2 ? 12 : 0;
        const value = 109 + dust * 15 + mottling - grout + (dust > 0.992 ? 19 : 0);
        const i = (y * size + x) * 4;
        pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = value;
        pixels.data[i + 3] = 255;
      }
    }
    context.putImageData(pixels, 0, 0);
  });
  map.wrapS = map.wrapT = RepeatWrapping;
  map.repeat.set(7, 15);
  map.anisotropy = 4;
  return map;
}

function wash() {
  return texture(128, (context, size) => {
    const glow = context.createRadialGradient(64, 39, 1, 64, 39, 63);
    glow.addColorStop(0, 'rgba(255,255,255,0.52)');
    glow.addColorStop(0.43, 'rgba(255,255,255,0.20)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = glow;
    context.fillRect(0, 0, size, size);
  });
}

function plaque(room) {
  return texture(256, (context) => {
    context.fillStyle = '#242424';
    context.fillRect(0, 70, 256, 116);
    context.fillStyle = '#f5f5f5';
    context.font = '38px Georgia, serif';
    context.textAlign = 'center';
    context.fillText(room.name, 128, 120, 225);
    context.font = '21px sans-serif';
    context.fillStyle = '#dedede';
    context.fillText(room.chinese, 128, 153, 225);
  });
}

function Solid({ size, at, color, roughness = 0.92, rotation, cast = false, receive = true }) {
  return <mesh position={at} rotation={rotation} castShadow={cast} receiveShadow={receive}>
    <boxGeometry args={size}/>
    <meshStandardMaterial color={color} roughness={roughness}/>
  </mesh>;
}

const crossbars = [-17.5, -14.5, -11.5, -8.5, -5.5, -2.5, 0.5, 3.5];

const oculusRibs = Array.from({ length: 12 }, (_, i) => {
  const angle = i * Math.PI / 6;
  const x = .73 * Math.cos(angle);
  const z = .73 * Math.sin(angle);
  const endX = 1.96 * Math.cos(angle + .68);
  const endZ = 1.96 * Math.sin(angle + .68);
  return {
    center: [(x + endX) / 2, 0, (z + endZ) / 2],
    rotation: [0, Math.atan2(endX - x, endZ - z), 0],
    length: Math.hypot(endX - x, endZ - z),
  };
});

function Oculus({ z, scale = 1 }) {
  return <group position={[0, 5.81, z]} scale={scale}>
    {[.73, 1.7, 1.96, 2.04].map((radius) => <mesh key={radius} rotation={[Math.PI / 2, 0, 0]} castShadow>
      <torusGeometry args={[radius, radius === 2.04 ? .046 : .027, 8, 72]}/>
      <meshStandardMaterial color={radius === 1.7 ? '#919191' : '#383838'} roughness={.6}/>
    </mesh>)}
    {oculusRibs.map(({ center, rotation, length }, i) => <Solid key={i}
      size={[.043, .056, length]} at={center} rotation={rotation} color="#494949" cast/>)}
  </group>;
}

function Building({ floorMap, ceilingMap, filigreeMap, rosetteMap }) {
  return <>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -7]} receiveShadow>
      <planeGeometry args={[15.7, 33.5]}/>
      <meshStandardMaterial map={floorMap} roughness={0.82}/>
    </mesh>
    <Solid size={[15.9, .2, 34]} at={[0, -.12, -7]} color="#343434"/>
    {[-1, 1].map((side) => <group key={side}>
      <Solid size={[.4, 5.8, 31.5]} at={[side * 7.64, 2.84, -6.3]} color={side < 0 ? '#9f9f9f' : '#adadad'}/>
      <Solid size={[.16, .19, 31.1]} at={[side * 7.37, .09, -6.3]} color="#323232"/>
      <Solid size={[3.3, .32, 29.6]} at={[side * 6.08, 5.77, -7.2]} color="#aaa" cast/>
      <mesh position={[side * 6.08, 5.598, -7.2]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3.08, 29.25]}/>
        <meshBasicMaterial map={ceilingMap} color="#d5d5d5" toneMapped={false}/>
      </mesh>
      <Solid size={[.18, .63, 21.2]} at={[side * 4.42, 5.94, -7]} color="#505050" cast/>
      <Solid size={[.07, .06, 25.2]} at={[side * 5.87, 5.02, -7.1]} color="#232323"/>
      <Solid size={[.08, .05, 29.4]} at={[side * 4.55, 5.56, -7.2]} color="#bdbdbd" roughness={.65}/>
      <Solid size={[.14, .09, 30.4]} at={[side * 7.34, 4.88, -6.2]} color="#545454" cast/>
      <mesh position={[side * 7.435, 4.66, -6.2]} rotation={[0, -side * Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[30.25, .39]}/>
        <meshStandardMaterial map={filigreeMap} color="#bcbcbc" roughness={.82}/>
      </mesh>
      <Solid size={[.028, .012, 26.9]} at={[side * 2.92, .008, -6.7]} color="#c0c0c0"/>
      {[-18.45, -13.65, -8.55, -3.45, 1.65, 6.9].map((z) =>
        <Solid key={z} size={[.45, 5.5, .21]} at={[side * 7.33, 2.75, z]} color="#929292" cast/>)}
      <Solid size={[1.27, 4.6, .53]} at={[side * 2.9, 2.3, 8.05]} color="#373737" cast/>
      <Solid size={[2.8, .27, .83]} at={[side * 1.99, .47, -6.45]} color="#2f2f2f" roughness={.53} cast/>
      {[-1, 1].map((leg) =>
        <Solid key={leg} size={[.15, .35, .66]} at={[side * 1.99 + leg * 1.12, .19, -6.45]} color="#191919" cast/>)}
    </group>)}
    <Solid size={[15.5, .35, 6.1]} at={[0, 5.77, 6.55]} color="#969696" cast/>
    <Solid size={[15.5, .35, 4.1]} at={[0, 5.77, -19.75]} color="#9b9b9b" cast/>
    <Solid size={[6.4, 1.58, .54]} at={[0, 5.0, 8.05]} color="#373737" cast/>
    <Solid size={[15.6, 5.65, .36]} at={[0, 2.81, -21.5]} color="#222222"/>
    <Solid size={[2.28, 4.71, .26]} at={[0, 2.36, -21.23]} color="#272727"/>
    <mesh position={[0, 2.75, -21.087]}>
      <planeGeometry args={[2.13, 2.13]}/>
      <meshBasicMaterial map={rosetteMap} transparent toneMapped={false} depthWrite={false}/>
    </mesh>
    {crossbars.map((z, i) => <group key={z}>
      <Solid size={[9.25, .21, .16]} at={[0, 6.05, z]} color="#666" cast/>
      {i < crossbars.length - 1 && <Solid size={[.12, .15, 3.42]} at={[i % 2 ? 1.65 : -1.65, 6.05, z + 1.5]}
        color="#777" rotation={[0, i % 2 ? .48 : -.48, 0]} cast/>}
    </group>)}
    <Solid size={[.14, .22, 21.3]} at={[0, 6.03, -7]} color="#606060" cast/>
    <Oculus z={-4.02}/>
    <Oculus z={-12.96} scale={.86}/>
    {[-3.66, 3.66].map((x) =>
      <Solid key={x} size={[.075, .045, 19.6]} at={[x, 5.56, -7.35]} color="#ededed" receive={false}/>)}
  </>;
}

function Artwork({ file }) {
  const map = useLoader(TextureLoader, `${import.meta.env.BASE_URL}frames/${file.replace(/\.png$/, '.webp')}`);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return <mesh position={[0, 2.42, .143]}>
    <planeGeometry args={[2.3, 2.3]}/>
    <meshBasicMaterial map={map} toneMapped={false}/>
  </mesh>;
}

function Bay({ bay, choose, drag, washMap, filigreeMap, focused, reduced }) {
  const { room, x, z, rotation } = bay;
  const plaqueMap = useMemo(() => plaque(room), [room]);
  const pool = useRef(null);
  const [hovered, setHovered] = useState(false);
  useEffect(() => () => plaqueMap.dispose(), [plaqueMap]);
  useFrame(({ invalidate }, elapsed) => {
    const opacity = hovered || focused ? 1 : .62;
    const material = pool.current;
    if (!material || Math.abs(material.opacity - opacity) < .004) return;
    material.opacity = reduced ? opacity : MathUtils.damp(material.opacity, opacity, 6, elapsed);
    invalidate();
  });

  return <group position={[x, 0, z]} rotation={[0, rotation, 0]}
    onClick={(event) => {
      if (event.delta > 7 || drag.current.moved) return;
      event.stopPropagation();
      choose(room);
    }}
    onPointerOver={(event) => {
      event.stopPropagation();
      event.nativeEvent.target.style.cursor = 'pointer';
      setHovered(true);
    }}
    onPointerOut={(event) => {
      event.nativeEvent.target.style.cursor = '';
      setHovered(false);
    }}>
    <Solid size={[4.25, 4.48, .29]} at={[0, 2.24, -.18]} color={rotation === 0 ? '#999' : '#b6b6b6'} cast/>
    <mesh position={[0, .59, -.032]} receiveShadow>
      <planeGeometry args={[4.21, 1.07]}/>
      <meshStandardMaterial map={filigreeMap} color="#c9c9c9" roughness={.95}/>
    </mesh>
    <Solid size={[4.25, .053, .05]} at={[0, 1.13, -.018]} color="#a2a2a2" roughness={.65}/>
    <mesh position={[0, 2.79, -.028]}>
      <planeGeometry args={[4.2, 3.9]}/>
      <meshBasicMaterial ref={pool} map={washMap} opacity={.62} transparent depthWrite={false} toneMapped={false}/>
    </mesh>
    <Solid size={[2.71, 2.71, .095]} at={[0, 2.42, .006]} color="#676767" roughness={.58} cast/>
    <Solid size={[2.58, 2.58, .16]} at={[0, 2.42, .045]} color="#1d1d1d" roughness={.52} cast/>
    <Solid size={[2.45, 2.45, .025]} at={[0, 2.42, .128]} color="#dedede"/>
    <Suspense fallback={null}><Artwork file={room.cover}/></Suspense>
    <mesh position={[0, .83, .03]}>
      <planeGeometry args={[1.32, 1.32]}/>
      <meshBasicMaterial map={plaqueMap} transparent toneMapped={false}/>
    </mesh>
    <Solid size={[.055, .37, .055]} at={[0, 4.73, 1.04]} color="#272727"/>
    <Solid size={[.22, .25, .36]} at={[0, 4.53, 1.04]} color="#292929" rotation={[-.47, 0, 0]} cast/>
    <mesh position={[0, 4.425, .99]} rotation={[-Math.PI / 2 - .47, 0, 0]}>
      <planeGeometry args={[.14, .21]}/>
      <meshBasicMaterial color="#ededed" toneMapped={false}/>
    </mesh>
  </group>;
}

function CameraRig({ focusIndex, reduced, drag, markers }) {
  const { camera, invalidate, size } = useThree();
  const desired = useMemo(() => new Vector3(), []);
  const target = useMemo(() => new Vector3(), []);
  const facing = useMemo(() => new Vector3(), []);
  const projected = useMemo(() => new Vector3(), []);
  const direction = useMemo(() => new Vector3(), []);
  const angular = useRef({ yaw: 0, pitch: 0 });
  const first = useRef(true);
  const pose = focusIndex < 0 ? overview : bayView(bays[focusIndex]);

  useEffect(() => { invalidate(); }, [focusIndex, invalidate, reduced]);

  useFrame((_, elapsed) => {
    const dt = Math.min(elapsed, .055);
    if (first.current) {
      camera.position.fromArray(reduced ? pose.position : entry.position);
      if (!reduced) camera.userData.lookDirection = new Vector3().fromArray(entry.target).sub(camera.position).normalize();
      angular.current.yaw = drag.current.yaw;
      angular.current.pitch = drag.current.pitch;
      first.current = false;
    }
    const fov = size.width / size.height < .8 ? 74 : 60;
    if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }

    desired.fromArray(pose.position);
    if (reduced) camera.position.copy(desired);
    else camera.position.lerp(desired, 1 - Math.exp(-2.3 * dt));

    facing.fromArray(pose.target).sub(desired).normalize();
    const yaw = Math.atan2(facing.x, -facing.z) + drag.current.yaw;
    const pitch = Math.asin(facing.y) + drag.current.pitch;
    const angles = angular.current;
    angles.yaw = reduced ? drag.current.yaw : MathUtils.damp(angles.yaw, drag.current.yaw, 6, dt);
    angles.pitch = reduced ? drag.current.pitch : MathUtils.damp(angles.pitch, drag.current.pitch, 6, dt);
    const easedYaw = yaw - drag.current.yaw + angles.yaw;
    const easedPitch = MathUtils.clamp(pitch - drag.current.pitch + angles.pitch, -.55, .63);
    direction.set(Math.sin(easedYaw) * Math.cos(easedPitch), Math.sin(easedPitch), -Math.cos(easedYaw) * Math.cos(easedPitch));
    target.copy(camera.position).add(direction);
    if (reduced || !camera.userData.lookDirection) camera.userData.lookDirection = target.clone().sub(camera.position);
    else camera.userData.lookDirection.lerp(direction, 1 - Math.exp(-4.6 * dt)).normalize();
    camera.lookAt(target.copy(camera.position).add(camera.userData.lookDirection));
    camera.updateMatrixWorld();

    const positions = [];
    for (const [index, bay] of bays.entries()) {
      const marker = markers.current[index];
      if (!marker) continue;
      projected.set(bay.x + Math.sin(bay.rotation) * .21, 1.07, bay.z + Math.cos(bay.rotation) * .21);
      const distance = projected.distanceTo(camera.position);
      projected.project(camera);
      const x = (projected.x * .5 + .5) * size.width;
      const y = (-projected.y * .5 + .5) * size.height;
      marker.hidden = true;
      if (projected.z > -1 && projected.z < 1 && x > 52 && x < size.width - 52 &&
          y > 110 && y < size.height - 109 && distance < 31) {
        positions.push({ marker, x, y, distance });
      }
    }
    const placed = [];
    for (const spot of positions.sort((a, b) => a.distance - b.distance)) {
      if (placed.some((other) => Math.abs(other.x - spot.x) < 103 && Math.abs(other.y - spot.y) < 40)) continue;
      spot.marker.style.transform = `translate3d(${spot.x}px,${spot.y}px,0) translate(-50%,-50%)`;
      spot.marker.hidden = false;
      placed.push(spot);
    }

    if (!reduced && (camera.position.distanceToSquared(desired) > .00004 ||
      camera.userData.lookDirection.distanceToSquared(direction) > .00004)) invalidate();
  });
  return null;
}

function Space({ choose, drag, focusIndex, reduced, markers }) {
  const [pattern, rosetteMap] = useLoader(TextureLoader, [
    `${import.meta.env.BASE_URL}materials/filigree.webp`,
    `${import.meta.env.BASE_URL}materials/rosette.webp`,
  ]);
  rosetteMap.colorSpace = SRGBColorSpace;
  const [filigreeMap, ceilingMap, friezeMap] = useMemo(() => [[4, 1], [3, 28], [45, 1]].map(([x, y]) => {
    const map = pattern.clone();
    map.colorSpace = SRGBColorSpace;
    map.wrapS = map.wrapT = RepeatWrapping;
    map.repeat.set(x, y);
    map.anisotropy = 4;
    return map;
  }), [pattern]);
  const floorMap = useMemo(stone, []);
  const washMap = useMemo(wash, []);
  useEffect(() => () => {
    for (const map of [floorMap, washMap, filigreeMap, ceilingMap, friezeMap]) map.dispose();
  }, [floorMap, washMap, filigreeMap, ceilingMap, friezeMap]);

  return <>
    <color attach="background" args={['#c4c4c4']}/>
    <hemisphereLight args={['#f6f6f6', '#a8a8a8', 1.55]}/>
    <ambientLight intensity={.38}/>
    <directionalLight position={[-9, 13, 3]} intensity={2.45} castShadow
      shadow-mapSize={[1536, 1536]} shadow-bias={-.0002} shadow-normalBias={.028} shadow-radius={2.4}
      shadow-camera-left={-16} shadow-camera-right={16} shadow-camera-top={17} shadow-camera-bottom={-17}
      shadow-camera-far={46}/>
    <Building {...{ floorMap, ceilingMap, rosetteMap }} filigreeMap={friezeMap}/>
    {bays.map((bay, index) => <Bay key={bay.room.id} {...{ bay, choose, drag, washMap, filigreeMap, reduced }} focused={index === focusIndex}/>)}
    <CameraRig {...{ focusIndex, reduced, drag, markers }}/>
  </>;
}

export default function Hall({ choose, drag, focusIndex, reduced, markers, onCreated }) {
  return <Canvas shadows="percentage" frameloop="demand" dpr={[1, 1.4]} camera={{ position: entry.position, near: .12, far: 70 }}
    gl={{ antialias: true, alpha: false, powerPreference: 'low-power', toneMapping: ACESFilmicToneMapping }}
    onCreated={({ gl, invalidate }) => {
      gl.shadowMap.autoUpdate = false;
      gl.shadowMap.needsUpdate = true;
      onCreated(gl.domElement, invalidate);
    }}>
    <Space {...{ choose, drag, focusIndex, reduced, markers }}/>
  </Canvas>;
}

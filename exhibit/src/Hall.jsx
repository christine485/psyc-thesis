import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import {
  ACESFilmicToneMapping, CanvasTexture, MathUtils, Object3D, RepeatWrapping, SRGBColorSpace,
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

function plaque(room) {
  return texture(256, (context) => {
    context.fillStyle = '#242424';
    context.fillRect(0, 70, 256, room.mentionOnly ? 158 : 116);
    context.fillStyle = '#f5f5f5';
    context.font = '38px Georgia, serif';
    context.textAlign = 'center';
    context.fillText(room.name, 128, 120, 225);
    context.font = '21px sans-serif';
    context.fillStyle = '#dedede';
    context.fillText(room.chinese, 128, 153, 225);
    if (room.mentionOnly) {
      context.font = '17px sans-serif';
      context.fillText('At least one mention', 128, 184, 225);
      context.fillText('至少一人提及', 128, 207, 225);
    }
  });
}

function Solid({ size, at, color, map, roughness = 0.92, rotation, cast = false, receive = true }) {
  return <mesh position={at} rotation={rotation} castShadow={cast} receiveShadow={receive}>
    <boxGeometry args={size}/>
    <meshStandardMaterial color={color} map={map} roughness={roughness}/>
  </mesh>;
}

const crossbars = [-17.5, -14.5, -11.5, -8.5, -5.5, -2.5, 0.5, 3.5];

function Building({ floorMap, wallMap }) {
  return <>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -7]} receiveShadow>
      <planeGeometry args={[15.7, 33.5]}/>
      <meshStandardMaterial map={floorMap} roughness={.73}/>
    </mesh>
    <Solid size={[15.9, .2, 34]} at={[0, -.12, -7]} color="#343434"/>
    {[-1, 1].map((side) => <group key={side}>
      <Solid size={[.4, 5.8, 31.5]} at={[side * 7.64, 2.84, -6.3]} color="#e9e9e9" map={wallMap} cast/>
      <Solid size={[.13, .13, 31.1]} at={[side * 7.38, .065, -6.3]} color="#292929"/>
      <Solid size={[3.3, .32, 29.6]} at={[side * 6.08, 5.77, -7.2]} color="#aaa" cast/>
      <Solid size={[.19, .52, 21.2]} at={[side * 4.42, 5.89, -7]} color="#686868" cast/>
      <Solid size={[.07, .06, 25.2]} at={[side * 6.3, 5.02, -7.1]} color="#232323"/>
      <Solid size={[.12, .09, 28.95]} at={[side * 4.53, 5.62, -7.2]} color="#383838"/>
      <mesh position={[side * 4.53, 5.572, -7.2]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[.067, 28.9]}/>
        <meshBasicMaterial color="#e8e8e8" toneMapped={false}/>
      </mesh>
      <Solid size={[.13, .12, 30.4]} at={[side * 7.34, 4.88, -6.2]} color="#525252" cast/>
      <Solid size={[.022, .012, 26.9]} at={[side * 4.9, .008, -6.7]} color="#969696"/>
      {[-18.45, -13.65, -8.55, -3.45, 1.65, 6.9].map((z) =>
        <Solid key={z} size={[.23, 5.5, .17]} at={[side * 7.39, 2.75, z]} color="#939393" cast/>)}
      <Solid size={[1.27, 4.6, .53]} at={[side * 2.9, 2.3, 8.05]} color="#373737" cast/>
      <Solid size={[2.8, .27, .83]} at={[side * 1.99, .47, -6.45]} color="#2f2f2f" roughness={.53} cast/>
      {[-1, 1].map((leg) =>
        <Solid key={leg} size={[.15, .35, .66]} at={[side * 1.99 + leg * 1.12, .19, -6.45]} color="#191919" cast/>)}
    </group>)}
    <Solid size={[15.5, .35, 6.1]} at={[0, 5.77, 6.55]} color="#969696" cast/>
    <Solid size={[15.5, .35, 4.1]} at={[0, 5.77, -19.75]} color="#9b9b9b" cast/>
    <Solid size={[6.4, 1.58, .54]} at={[0, 5.0, 8.05]} color="#373737" cast/>
    <Solid size={[15.6, 5.65, .36]} at={[0, 2.81, -21.5]} color="#b4b4b4" map={wallMap} cast/>
    {crossbars.map((z) =>
      <Solid key={z} size={[9.25, .17, .11]} at={[0, 6.05, z]} color="#777" cast/>)}
    {[-2.94, 0, 2.94].map((x) =>
      <Solid key={x} size={[.10, .16, 21.3]} at={[x, 6.03, -7]} color="#696969" cast/>)}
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

function Bay({ bay, choose, drag, focused, reduced }) {
  const { room, x, z, rotation } = bay;
  const plaqueMap = useMemo(() => plaque(room), [room]);
  const lamp = useRef(null);
  const target = useMemo(() => new Object3D(), []);
  const [hovered, setHovered] = useState(false);
  useEffect(() => () => plaqueMap.dispose(), [plaqueMap]);
  useFrame(({ invalidate }, elapsed) => {
    const intensity = hovered || focused ? 27 : 22;
    const light = lamp.current;
    if (!light || Math.abs(light.intensity - intensity) < .01) return;
    light.intensity = reduced ? intensity : MathUtils.damp(light.intensity, intensity, 5, elapsed);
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
    {rotation === 0
      ? <Solid size={[4.25, 4.48, .29]} at={[0, 2.24, -.18]} color="#acacac" cast/>
      : <mesh position={[0, 2.24, -.058]}>
        <planeGeometry args={[4.25, 4.48]}/>
        <meshBasicMaterial colorWrite={false} depthWrite={false}/>
      </mesh>}
    <Solid size={[2.37, 2.37, .13]} at={[0, 2.42, -.05]} color="#3c3c3c" roughness={.65}/>
    <Solid size={[2.71, 2.71, .095]} at={[0, 2.42, .006]} color="#676767" roughness={.58} cast/>
    <Solid size={[2.58, 2.58, .16]} at={[0, 2.42, .045]} color="#1d1d1d" roughness={.52} cast/>
    <Solid size={[2.45, 2.45, .025]} at={[0, 2.42, .128]} color="#dedede"/>
    {room.cover && <Suspense fallback={null}><Artwork file={room.cover}/></Suspense>}
    <mesh position={[0, .83, .03]}>
      <planeGeometry args={[1.32, 1.32]}/>
      <meshBasicMaterial map={plaqueMap} transparent toneMapped={false}/>
    </mesh>
    <Solid size={[.045, .42, .045]} at={[0, 4.77, 1.05]} color="#252525"/>
    <group position={[0, 4.54, 1.05]} rotation={[.43, 0, 0]}>
      <mesh castShadow>
        <cylinderGeometry args={[.103, .118, .275, 24]}/>
        <meshStandardMaterial color="#242424" roughness={.43}/>
      </mesh>
      <mesh position={[0, -.139, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <circleGeometry args={[.091, 24]}/>
        <meshBasicMaterial color="#fff" toneMapped={false}/>
      </mesh>
    </group>
    <primitive object={target} position={[0, 2.42, -.12]}/>
    <spotLight ref={lamp} target={target} position={[0, 4.407, .994]} angle={.49} penumbra={.72}
      intensity={22} distance={7.6} decay={2}/>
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
      const halfWidth = marker.offsetWidth / 2;
      const halfHeight = marker.offsetHeight / 2;
      if (projected.z > -1 && projected.z < 1 && x > halfWidth + 6 && x < size.width - halfWidth - 6 &&
          y > 110 && y < size.height - 109 && distance < 31) {
        positions.push({ marker, x, y, halfWidth, halfHeight, distance });
      }
    }
    const placed = [];
    for (const spot of positions.sort((a, b) => a.distance - b.distance)) {
      if (placed.some((other) => Math.abs(other.x - spot.x) < other.halfWidth + spot.halfWidth + 7 &&
          Math.abs(other.y - spot.y) < other.halfHeight + spot.halfHeight + 5)) continue;
      spot.marker.style.transform = `translate3d(${spot.x}px,${spot.y}px,0) translate(-50%,-50%)`;
      placed.push(spot);
    }
    const visible = new Set(placed.map((spot) => spot.marker));
    for (const marker of markers.current) if (marker) marker.hidden = !visible.has(marker);

    if (!reduced && (camera.position.distanceToSquared(desired) > .00004 ||
      camera.userData.lookDirection.distanceToSquared(direction) > .00004)) invalidate();
  });
  return null;
}

function Space({ choose, drag, focusIndex, reduced, markers }) {
  const wallMap = useLoader(TextureLoader, `${import.meta.env.BASE_URL}materials/wall-strata.webp`);
  wallMap.colorSpace = SRGBColorSpace;
  wallMap.anisotropy = 4;
  const floorMap = useMemo(stone, []);
  useEffect(() => () => floorMap.dispose(), [floorMap]);

  return <>
    <color attach="background" args={['#dddddd']}/>
    <hemisphereLight args={['#fafafa', '#727272', 1.12]}/>
    <ambientLight intensity={.22}/>
    <directionalLight position={[-12, 18, 9]} intensity={2.55} castShadow
      shadow-mapSize={[1536, 1536]} shadow-bias={-.0002} shadow-normalBias={.027} shadow-radius={3.2}
      shadow-camera-left={-17} shadow-camera-right={17} shadow-camera-top={20} shadow-camera-bottom={-18}
      shadow-camera-far={55}/>
    <directionalLight position={[7, 3, -9]} intensity={.33}/>
    <Building {...{ floorMap, wallMap }}/>
    {bays.map((bay, index) => <Bay key={bay.room.id} {...{ bay, choose, drag, reduced }} focused={index === focusIndex}/>)}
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

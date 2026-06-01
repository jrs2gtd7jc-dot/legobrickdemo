import React, { useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import * as THREE from 'three';
import './styles.css';

function createOpenBox(width, height, depth, material) {
  const x = width / 2;
  const y = height / 2;
  const z = depth / 2;
  const positions = [];
  const addFace = (a, b, c, d) => {
    positions.push(...a, ...b, ...c, ...a, ...c, ...d);
  };

  addFace([-x, y, -z], [-x, y, z], [x, y, z], [x, y, -z]);
  addFace([-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]);
  addFace([x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z]);
  addFace([-x, -y, -z], [-x, -y, z], [-x, y, z], [-x, y, -z]);
  addFace([x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z]);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}

function createBottomPlate(width, depth, antiStudRadius, positions, material) {
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, -depth / 2);
  shape.lineTo(width / 2, -depth / 2);
  shape.lineTo(width / 2, depth / 2);
  shape.lineTo(-width / 2, depth / 2);
  shape.lineTo(-width / 2, -depth / 2);

  positions.forEach(([x, z]) => {
    const hole = new THREE.Path();
    hole.absarc(x, z, antiStudRadius, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  });

  const plate = new THREE.Mesh(new THREE.ShapeGeometry(shape), material);
  plate.rotation.x = Math.PI / 2;
  plate.position.y = -0.601;
  plate.receiveShadow = true;
  return plate;
}

function createBrick() {
  const brick = new THREE.Group();

  const red = new THREE.MeshStandardMaterial({
    color: '#00a7a5',
    roughness: 0.44,
    metalness: 0.02,
  });

  const darkRed = new THREE.MeshStandardMaterial({
    color: '#007171',
    roughness: 0.5,
    metalness: 0.01,
  });

  const recess = new THREE.MeshStandardMaterial({
    color: '#003c3d',
    roughness: 0.62,
    metalness: 0,
    side: THREE.DoubleSide,
  });

  const socketBase = new THREE.MeshStandardMaterial({
    color: '#00292a',
    roughness: 0.7,
    metalness: 0,
  });

  const antiStudPositions = [];
  for (let x = -1.8; x <= 1.8; x += 1.2) {
    for (let z = -0.6; z <= 0.6; z += 1.2) {
      antiStudPositions.push([x, z]);
    }
  }

  const body = createOpenBox(4.8, 1.2, 2.4, red);
  body.castShadow = true;
  body.receiveShadow = false;
  brick.add(body);
  brick.add(createBottomPlate(4.8, 2.4, 0.42, antiStudPositions, red));

  const studGeometry = new THREE.CylinderGeometry(0.42, 0.42, 0.32, 48);
  for (let x = -1.8; x <= 1.8; x += 1.2) {
    for (let z = -0.6; z <= 0.6; z += 1.2) {
      const stud = new THREE.Mesh(studGeometry, red);
      stud.position.set(x, 0.76, z);
      stud.castShadow = true;
      stud.receiveShadow = true;
      brick.add(stud);
    }
  }

  const antiStudWallGeometry = new THREE.CylinderGeometry(0.42, 0.42, 0.42, 48, 1, true);
  const antiStudBaseGeometry = new THREE.CylinderGeometry(0.42, 0.42, 0.05, 48);
  antiStudPositions.forEach(([x, z]) => {
    const wall = new THREE.Mesh(antiStudWallGeometry, recess);
    wall.position.set(x, -0.38, z);
    wall.receiveShadow = true;
    brick.add(wall);

    const base = new THREE.Mesh(antiStudBaseGeometry, socketBase);
    base.position.set(x, -0.145, z);
    base.receiveShadow = true;
    brick.add(base);
  });

  brick.rotation.set(-0.32, 0.62, 0);
  return brick;
}

function BrickViewer() {
  const mountRef = useRef(null);

  useEffect(() => {
    const mount = mountRef.current;
    const scene = new THREE.Scene();
    scene.background = null;

    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    camera.position.set(5.8, 4.1, 6.2);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.appendChild(renderer.domElement);

    const brick = createBrick();
    scene.add(brick);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 16),
      new THREE.ShadowMaterial({ color: '#625247', opacity: 0.18 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.18;
    floor.receiveShadow = true;
    scene.add(floor);

    const keyLight = new THREE.DirectionalLight('#ffffff', 3.1);
    keyLight.position.set(4, 7, 5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    scene.add(keyLight);

    const fillLight = new THREE.HemisphereLight('#fff4df', '#6e8aa0', 1.7);
    scene.add(fillLight);

    let isDragging = false;
    let lastX = 0;
    let lastY = 0;
    let targetRotationX = brick.rotation.x;
    let targetRotationY = brick.rotation.y;

    const resize = () => {
      const { clientWidth, clientHeight } = mount;
      renderer.setSize(clientWidth, clientHeight, false);
      camera.aspect = clientWidth / clientHeight;
      camera.updateProjectionMatrix();
    };

    const onPointerDown = (event) => {
      isDragging = true;
      lastX = event.clientX;
      lastY = event.clientY;
      renderer.domElement.setPointerCapture(event.pointerId);
      mount.classList.add('is-dragging');
    };

    const onPointerMove = (event) => {
      if (!isDragging) return;
      const deltaX = event.clientX - lastX;
      const deltaY = event.clientY - lastY;
      lastX = event.clientX;
      lastY = event.clientY;
      targetRotationY += deltaX * 0.012;
      targetRotationX += deltaY * 0.012;
      targetRotationX = Math.max(-1.25, Math.min(1.25, targetRotationX));
    };

    const onPointerUp = (event) => {
      isDragging = false;
      if (renderer.domElement.hasPointerCapture(event.pointerId)) {
        renderer.domElement.releasePointerCapture(event.pointerId);
      }
      mount.classList.remove('is-dragging');
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerUp);

    const observer = new ResizeObserver(resize);
    observer.observe(mount);
    resize();

    let frameId;
    const animate = () => {
      brick.rotation.x += (targetRotationX - brick.rotation.x) * 0.14;
      brick.rotation.y += (targetRotationY - brick.rotation.y) * 0.14;
      renderer.render(scene, camera);
      frameId = requestAnimationFrame(animate);
    };
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      observer.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerUp);
      renderer.dispose();
      mount.removeChild(renderer.domElement);
    };
  }, []);

  return <main ref={mountRef} className="viewer" aria-label="Rotatable 3D LEGO brick" />;
}

createRoot(document.getElementById('root')).render(<BrickViewer />);

let targetObject = null;
let isFlying = false;

const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
const movePlane = new THREE.Plane();
const intersectionPoint = new THREE.Vector3();

let isDraggingSun = false;
const dragOffset = new THREE.Vector3();

let timeScale = 1;

// Scene
const scene = new THREE.Scene();

// Camera
const camera = new THREE.PerspectiveCamera(
  75,
  window.innerWidth / window.innerHeight,
  0.1,
  1000
);
camera.position.set(0, 0, 80);

// Renderer
const renderer = new THREE.WebGLRenderer({
  canvas: document.querySelector('#bg'),
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);

const textureLoader = new THREE.TextureLoader();

// 🌌 Sky
const spaceTexture = textureLoader.load('assets/space.jpg');
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(500, 64, 64),
  new THREE.MeshBasicMaterial({
    map: spaceTexture,
    side: THREE.BackSide,
  })
);
scene.add(sky);

// 🌞 Solar System
const solarSystem = new THREE.Group();
scene.add(solarSystem);

// Sun
const sun = new THREE.Mesh(
  new THREE.SphereGeometry(5, 32, 32),
  new THREE.MeshBasicMaterial({
    map: textureLoader.load('assets/sun.jpg'),
  })
);
solarSystem.add(sun);

// 🌍 PLANETS (REALISTIC SCALED)
const planets = [
  { name:"Mercury", size:0.8, distance:10, orbitSpeed:0.04, rotationSpeed:0.004, texture:'assets/mercury.jpg' },
  { name:"Venus", size:1.2, distance:15, orbitSpeed:0.015, rotationSpeed:0.002, texture:'assets/venus.jpg' },
  { name:"Earth", size:1.3, distance:20, orbitSpeed:0.01, rotationSpeed:0.02, texture:'assets/earth.jpg' },
  { name:"Mars", size:1, distance:26, orbitSpeed:0.008, rotationSpeed:0.018, texture:'assets/mars.jpg' },
  { name:"Jupiter", size:3, distance:40, orbitSpeed:0.002, rotationSpeed:0.04, texture:'assets/jupiter.jpg' },
  { name:"Saturn", size:2.5, distance:55, orbitSpeed:0.0015, rotationSpeed:0.038, texture:'assets/saturn.jpg' },
  { name:"Uranus", size:2, distance:70, orbitSpeed:0.001, rotationSpeed:0.03, texture:'assets/uranus.jpg' },
  { name:"Neptune", size:2, distance:85, orbitSpeed:0.0008, rotationSpeed:0.032, texture:'assets/neptune.jpg' }
];

const planetMeshes = [];

planets.forEach((planet) => {
  const geometry = new THREE.SphereGeometry(planet.size, 32, 32);

  const material = new THREE.MeshStandardMaterial({
    map: textureLoader.load(planet.texture)
  });

  const mesh = new THREE.Mesh(geometry, material);

  planet.mesh = mesh;
  planet.angle = Math.random() * Math.PI * 2;

  solarSystem.add(mesh);
  planetMeshes.push(mesh);

  createOrbit(planet.distance);

  // 🪐 SATURN RINGS
  if (planet.name === "Saturn") {
    const ringGeometry = new THREE.RingGeometry(
      planet.size * 1.5,
      planet.size * 2.5,
      64
    );

    const ringMaterial = new THREE.MeshBasicMaterial({
      map: textureLoader.load('assets/saturn_ring.jpg'), // optional texture
      side: THREE.DoubleSide,
      transparent: true
    });

    const ring = new THREE.Mesh(ringGeometry, ringMaterial);

    // Rotate ring to be flat
    ring.rotation.x = Math.PI / 2;

    // Attach to Saturn
    mesh.add(ring);
  }
});

// Light
solarSystem.add(new THREE.PointLight(0xffffff, 2));

// Stars
for (let i = 0; i < 500; i++) {
  const star = new THREE.Mesh(
    new THREE.SphereGeometry(0.2),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  star.position.set(
    THREE.MathUtils.randFloatSpread(400),
    THREE.MathUtils.randFloatSpread(400),
    THREE.MathUtils.randFloatSpread(400)
  );
  scene.add(star);
}

// Controls
const controls = new THREE.OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.enableZoom = true;
controls.enablePan = true;
controls.enableRotate = true;
controls.minDistance = 1;
controls.maxDistance = 10000;

// Movement
const keys = { w:false, a:false, s:false, d:false };

window.addEventListener("keydown", e => { if (e.key in keys) keys[e.key] = true; });
window.addEventListener("keyup", e => { if (e.key in keys) keys[e.key] = false; });

// Animation
function animate() {
  requestAnimationFrame(animate);

  controls.update();
  sky.position.copy(camera.position);

  // Orbit system
  planets.forEach((planet) => {
    planet.angle += planet.orbitSpeed * timeScale;

    planet.mesh.position.set(
      Math.cos(planet.angle) * planet.distance,
      0,
      Math.sin(planet.angle) * planet.distance
    );

    planet.mesh.rotation.y += planet.rotationSpeed;
  });

  // Movement
  const speed = 0.5;
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);

  const right = new THREE.Vector3().crossVectors(dir, camera.up).normalize();

  if (keys.w) camera.position.add(dir.clone().multiplyScalar(speed));
  if (keys.s) camera.position.add(dir.clone().multiplyScalar(-speed));
  if (keys.a) camera.position.add(right.clone().multiplyScalar(-speed));
  if (keys.d) camera.position.add(right.clone().multiplyScalar(speed));

  // Fly (no lock)
  if (isFlying && targetObject) {
    const targetPos = targetObject.position.clone().add(solarSystem.position);
    const desired = targetPos.clone().add(new THREE.Vector3(15,8,15));

    camera.position.lerp(desired, 0.05);
    camera.lookAt(targetPos);

    if (camera.position.distanceTo(desired) < 0.5) {
      isFlying = false;
    }
  }

  renderer.render(scene, camera);
}
animate();

// Resize
window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
});

// CLICK (ALL OBJECTS)
window.addEventListener('click', (event) => {
  if (isDraggingSun) return;

  mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
  mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

  raycaster.setFromCamera(mouse, camera);

  const intersects = raycaster.intersectObjects([sun, ...planetMeshes]);

  if (intersects.length > 0) {
    const obj = intersects[0].object;
    targetObject = obj;
    isFlying = true;
    showInfo(obj);
  }
});

// INFO PANEL
function showInfo(obj) {
  const panel = document.getElementById("infoPanel");
  const name = document.getElementById("planetName");
  const info = document.getElementById("planetInfo");

  panel.style.display = "block";

  if (obj === sun) {
    name.innerText = "Sun ☀️";
    info.innerText = "Center of the Solar System";
    return;
  }

  const planet = planets.find(p => p.mesh === obj);

  if (planet) {
    name.innerText = planet.name;
    info.innerText = `Distance: ${planet.distance}\nOrbit Speed: ${planet.orbitSpeed}`;
  }
}

// ORBIT LINES
function createOrbit(radius) {
  const points = [];

  for (let i = 0; i <= 100; i++) {
    const angle = (i / 100) * Math.PI * 2;
    points.push(new THREE.Vector3(
      Math.cos(angle) * radius,
      0,
      Math.sin(angle) * radius
    ));
  }

  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const material = new THREE.LineBasicMaterial({ color: 0xffffff });

  const orbit = new THREE.Line(geometry, material);
  solarSystem.add(orbit);
}
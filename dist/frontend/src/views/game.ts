import * as THREE from "three";
import { PointerLockControls } from "three/examples/jsm/controls/PointerLockControls.js";
import { type View, registerView } from "./viewRegistry";

/**
 * "game" view – a fully-contained port of the standalone HTML demo
 * to your view system. Everything is scoped to the provided
 * `container` element, so multiple views can coexist without
 * interfering with global document state.
 */
const gameView: View = {
  name: "game",
  label: "3‑D Chat Demo",
  description:
    "Simple 3‑D FPS Ray‑Casting edition with sprite painting and ground detection.",
  render(container: HTMLElement) {
    /* ───────── Container prep ───────── */
    container.innerHTML = "";
    container.style.position = "relative";
    container.style.overflow = "hidden";
    container.tabIndex = 0; // needed for PointerLock to capture keys

    /* ───────── Click‑to‑play overlay ───────── */
    const blocker = document.createElement("div");
    blocker.textContent = "Click to play";
    Object.assign(blocker.style, {
      position: "absolute",
      inset: "0",
      display: "flex",
      justifyContent: "center",
      alignItems: "center",
      background: "rgba(0,0,0,0.5)",
      color: "#fff",
      font: "24px sans-serif",
      cursor: "pointer",
      userSelect: "none",
    } as Partial<CSSStyleDeclaration>);
    container.appendChild(blocker);

    /* ───────── Three.js essentials ───────── */
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);
    scene.fog = new THREE.Fog(0x000000, 0, 750);

    const camera = new THREE.PerspectiveCamera(
      75,
      container.clientWidth / container.clientHeight,
      1,
      1000
    );

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    /* ───────── Lighting ───────── */
    scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 1));
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.5);
    dirLight.position.set(1, 1, 1);
    scene.add(dirLight);

    /* ───────── Pointer‑lock controls ───────── */
    const controls = new PointerLockControls(camera, renderer.domElement);
    blocker.addEventListener("click", () => controls.lock());
    controls.addEventListener("lock", () => (blocker.style.display = "none"));
    controls.addEventListener("unlock", () => (blocker.style.display = "flex"));
    scene.add(controls.getObject());

    /* ───────── Ray‑casting helpers ───────── */
    const forward = new THREE.Vector3();

    // We know these are Meshes – type alias helps later
    type CubeMesh = THREE.Mesh<THREE.BoxGeometry, THREE.Material | THREE.Material[]>;
    const hittable: CubeMesh[] = [];

    const viewRay = new THREE.Raycaster(); // forward‑facing ray (highlight / shoot)
    const groundRay = new THREE.Raycaster(); // downward‑facing ray (ground detection)
    const down = new THREE.Vector3(0, -1, 0);

    /* ───────── Movement state ───────── */
    const move = { f: false, b: false, l: false, r: false };
    const velocity = new THREE.Vector3();
    const direction = new THREE.Vector3();
    const SPEED = 400;
    const JUMP = 100;
    const PLAYER_HEIGHT = 10;
    let grounded = false;

    let vSpeed = 0;
    const gravity = 9.81 * 6;

    function onKey(e: KeyboardEvent) {
      const pressed = e.type === "keydown";
      switch (e.code) {
        case "Space":
          if (pressed && grounded) vSpeed = -JUMP;
          break;
        case "KeyW":
        case "ArrowUp":
          move.f = pressed;
          break;
        case "KeyS":
        case "ArrowDown":
          move.b = pressed;
          break;
        case "KeyA":
        case "ArrowLeft":
          move.l = pressed;
          break;
        case "KeyD":
        case "ArrowRight":
          move.r = pressed;
          break;
      }
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);

    /* ───────── World geometry ───────── */
    const floorGeo = new THREE.PlaneGeometry(2000, 2000, 100, 100);
    floorGeo.rotateX(-Math.PI / 2);
    const floor = new THREE.Mesh(
      floorGeo,
      new THREE.MeshBasicMaterial({ color: 0x228b22, wireframe: true })
    );
    scene.add(floor);

    /* ───────── Materials ───────── */
    const cubeUniforms = { time: { value: 0 } };

    const vertexShader = /* glsl */ `
      varying vec3 vWorldPosition;
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPosition.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
      }
    `;

    const fragmentShader = /* glsl */ `
      precision highp float;
      varying vec3 vWorldPosition;
      uniform float time;

      void main() {
        float r = length(vWorldPosition.xz) * 0.05;
        float angle = atan(vWorldPosition.z, vWorldPosition.x);

        float red   = 0.5 + 0.5 * sin(angle + time);
        float green = 0.5 + 0.5 * sin(r + time * 1.3);
        float blue  = 0.5 + 0.5 * sin(angle + r + time * 2.0);

        gl_FragColor = vec4(red, green, blue, 1.0);
      }
    `;

    const shaderMat = new THREE.ShaderMaterial({
      uniforms: cubeUniforms,
      vertexShader,
      fragmentShader,
    });

    const texture = new THREE.TextureLoader().load(
      "https://threejs.org/examples/textures/crate.gif"
    );
    texture.colorSpace = THREE.SRGBColorSpace;
    const texturedMat = new THREE.MeshStandardMaterial({ map: texture });

    /* ───────── Cubes ───────── */
    const boxGeo = new THREE.BoxGeometry(20, 20, 20);
    for (let i = 0; i < 300; i++) {
      const mat = i % 2 === 0 ? shaderMat : texturedMat.clone();
      // Ensure an emissive slot exists so we can highlight later
      if (!(mat as any).emissive) {
        (mat as any).emissive = new THREE.Color(0x000000);
      }

      const box = new THREE.Mesh(boxGeo, mat) as CubeMesh;
      box.position.set(Math.random() * 1600 - 800, 10, Math.random() * 1600 - 800);
      scene.add(box);
      hittable.push(box);
    }

    /* ───────── Sprite helpers ───────── */
    const spriteTex = new THREE.TextureLoader().load(
      "https://threejs.org/examples/textures/sprite.png"
    );
    spriteTex.colorSpace = THREE.SRGBColorSpace;
    const baseSpriteMat = new THREE.SpriteMaterial({ map: spriteTex, transparent: true });

    function dropSprite(hit: THREE.Intersection) {
      const s = new THREE.Sprite(baseSpriteMat.clone());
      s.position.copy(hit.point);
      if (hit.face) s.position.addScaledVector(hit.face.normal, 0.05);
      const size = 10;
      s.scale.set(size, size, 1);
      scene.add(s);
    }

    /* ───────── Main loop ───────── */
    let prev = performance.now();
    camera.position.set(0, 100, 0);

    function animate() {
      const now = performance.now();
      const delta = (now - prev) / 1000;
      requestAnimationFrame(animate);

      // Gravity
      vSpeed += gravity * delta;

      // Horizontal movement
      if (controls.isLocked) {
        velocity.x -= velocity.x * 10 * delta;
        velocity.z -= velocity.z * 10 * delta;

        direction.z = Number(move.f) - Number(move.b);
        direction.x = Number(move.r) - Number(move.l);
        direction.normalize();

        if (move.f || move.b) velocity.z -= direction.z * SPEED * delta;
        if (move.l || move.r) velocity.x -= direction.x * SPEED * delta;

        controls.moveRight(-velocity.x * delta);
        controls.moveForward(-velocity.z * delta);
      }

      // Ground detection directly beneath the camera
      groundRay.set(camera.position, down);
      const groundHit = groundRay.intersectObjects([...hittable, floor], false)[0];
      const groundY = groundHit ? groundHit.point.y + PLAYER_HEIGHT : -Infinity;

      camera.position.y = Math.max(groundY, camera.position.y - vSpeed * delta);
      grounded = vSpeed >= 0 && Math.abs(camera.position.y - groundY) < 0.1;
      if (grounded) vSpeed = 0;

      // Update animated cube shader
      cubeUniforms.time.value = now * 0.001;

      /* ───────── Forward ray (highlight) ───────── */
      const hits = viewRay.intersectObjects(hittable, false) as THREE.Intersection<CubeMesh>[];
      if (hits.length) {
        const primary = hits[0].object as CubeMesh;
        ((primary.material as any).emissive)?.set(0xff0000);
        for (let i = 1; i < hits.length; i++) {
          const mesh = hits[i].object as CubeMesh;
          ((mesh.material as any).emissive)?.set(0x000000);
        }
      } else {
        hittable.forEach((mesh) => {
          ((mesh.material as any).emissive)?.set(0x000000);
        });
      }

      prev = now;
      renderer.render(scene, camera);
    }
    animate();

    /* ───────── Shoot / paint on click ───────── */
    function onMouseDown(e: MouseEvent) {
      if (!controls.isLocked) return;
      const isRight = e.button === 2 || e.ctrlKey;

      viewRay.set(camera.position, camera.getWorldDirection(forward).normalize());
      const hit = viewRay.intersectObjects(hittable, false)[0] as THREE.Intersection<CubeMesh> | undefined;

      if (hit) {
        const mesh = hit.object as CubeMesh;
        if (isRight) {
          scene.remove(mesh);
          hittable.splice(hittable.indexOf(mesh), 1);
        } else {
          dropSprite(hit);
        }
      } else if (!isRight) {
        const floorHit = viewRay.intersectObject(floor, false)[0];
        if (floorHit) dropSprite(floorHit);
      }
    }

    renderer.domElement.addEventListener("mousedown", onMouseDown);
    renderer.domElement.addEventListener("contextmenu", (e) => e.preventDefault());

    /* ───────── Handle resizes ───────── */
    function onResize() {
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    }
    window.addEventListener("resize", onResize);

    /* ───────── (Optional) cleanup hook ───────── */
    // If your view system supports teardown, you could return a cleanup
    // function here and detach listeners / dispose resources.
  },
};

registerView(gameView);
export default gameView;

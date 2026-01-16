import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// --- Shared Helper for Scene Setup ---
function createCommonScene(container) {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, container.clientWidth / container.clientHeight, 0.1, 1000);

    // Mobile detection
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);

    const renderer = new THREE.WebGLRenderer({
        antialias: !isMobile,
        alpha: true,
        powerPreference: isMobile ? 'default' : 'high-performance'
    });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = !isMobile;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    // Ligths
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
    scene.add(ambientLight);
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.5);
    keyLight.position.set(10, 15, 10);
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight(0xffffff, 0.8);
    fillLight.position.set(-10, 5, 5);
    scene.add(fillLight);
    const backLight = new THREE.DirectionalLight(0xffffff, 0.6);
    backLight.position.set(0, 5, -10);
    scene.add(backLight);
    const hemisphereLight = new THREE.HemisphereLight(0xffffff, 0x444444, 0.4);
    scene.add(hemisphereLight);
    const spotLight = new THREE.SpotLight(0xffffff, 1.0);
    spotLight.position.set(15, 20, 15);
    spotLight.angle = Math.PI / 6;
    spotLight.penumbra = 0.3;
    spotLight.decay = 2;
    spotLight.distance = 100;
    scene.add(spotLight);

    // Controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = isMobile ? 0.1 : 0.05;
    controls.minDistance = 10;
    controls.maxDistance = 50;
    controls.target.set(0, 0, 0);
    controls.enableZoom = false;

    if (isMobile) {
        controls.rotateSpeed = 0.5;
        controls.zoomSpeed = 0.5;
        controls.enableZoom = true; // Use touch pinch for zoom which is fine
        controls.enableRotate = true;
        controls.enablePan = true;
        controls.touches = {
            ONE: THREE.TOUCH.ROTATE,
            TWO: THREE.TOUCH.DOLLY_PAN
        };
    }

    // Resize
    const handleResize = () => {
        const width = container.clientWidth;
        const height = container.clientHeight;
        if (width === 0 || height === 0) return;

        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.setSize(width, height, false);
    };

    // Use ResizeObserver for local resizing
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);
    // Explicit window listener for layout shifts
    window.addEventListener('resize', handleResize);

    return { scene, camera, renderer, controls };
}

// ==========================================
// MOBILE INIT
// ==========================================
// ==========================================
// MOBILE INIT
// ==========================================
export function initMobile(containerId, initialTextureUrl = null) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const { scene, camera, renderer, controls } = createCommonScene(container);

    // Initial Camera Position
    const defaultCamPos = new THREE.Vector3(18, 14, 25);
    const expandedCamPos = new THREE.Vector3(18, 14, 25); // Keep same angle, just offset
    const defaultTarget = new THREE.Vector3(0, 0, 0);
    const expandedTarget = new THREE.Vector3(0, -6, 0); // Shift center down = Model moves UP

    camera.position.copy(defaultCamPos);

    // Zoom Handler
    container.addEventListener('view-change', (e) => {
        const isExpanded = e.detail.mode === 'expanded';
        const targetPos = isExpanded ? expandedCamPos : defaultCamPos;
        const targetLook = isExpanded ? expandedTarget : defaultTarget;
        animateCamera(camera, controls, targetPos, targetLook);
    });

    // Loader
    const textureLoader = new THREE.TextureLoader();
    const rgbeLoader = new RGBELoader();

    // Create Loader Div
    const loaderDiv = document.createElement('div');
    loaderDiv.id = 'mobile-loader';
    loaderDiv.textContent = 'Loading 3D Model...';
    Object.assign(loaderDiv.style, {
        position: 'absolute',
        top: '40%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        fontSize: '1.2em',
        fontWeight: '300',
        color: '#ffffff',
        textAlign: 'center',
        zIndex: '10'
    });
    container.appendChild(loaderDiv);

    // Load Textures & Build
    const loadEnv = new Promise((resolve, reject) => {
        rgbeLoader.setPath('textures/').load('royal_esplanade_1k.hdr', (texture) => {
            texture.mapping = THREE.EquirectangularReflectionMapping;
            scene.environment = texture;
            resolve(texture);
        }, undefined, (err) => {
            console.error('HDR Load Error:', err);
            reject(err);
        });
    });

    const materials = {}; // Local materials object

    const loadWallpaper = initialTextureUrl
        ? new THREE.TextureLoader().loadAsync(initialTextureUrl).then(t => { t.colorSpace = THREE.SRGBColorSpace; return t; })
        : createWallpaperTexture();

    Promise.all([
        loadEnv,
        createLauncherTexture().then(t => materials.launcherTexture = t),
        createAppTexture().then(t => materials.appTexture = t),
        loadWallpaper.then(t => materials.wallpaperTexture = t),
        createBackTexture('silver').then(t => materials.backTextureSilver = t),
        createBackTexture('green').then(t => materials.backTextureGreen = t),
        createBackTexture('purple').then(t => materials.backTexturePurple = t),
        createMirrorPanelTexture().then(t => materials.mirrorPanelTexture = t)
    ]).then(() => {
        if (loaderDiv) loaderDiv.style.display = 'none';
        // Create Materials with local scope
        createMaterials(materials, scene.environment);

        const phoneGroup = createPhone(materials);
        phoneGroup.position.set(0, 0, 0);
        scene.add(phoneGroup);

        setupMobileInteraction(container, camera, phoneGroup, materials);

        animate();
    }).catch(err => {
        console.error("Error loading textures:", err);
        if (loaderDiv) loaderDiv.textContent = 'Error loading textures.';
    });

    // Texture Update Handler
    container.addEventListener('update-texture', (e) => {
        const url = e.detail.url;
        if (url && materials.screen) {
            new THREE.TextureLoader().load(url, (tex) => {
                tex.colorSpace = THREE.SRGBColorSpace;
                // Phone textures might need flipY depending on source, usually false for standard images mapped to plane
                tex.center.set(0.5, 0.5);
                tex.rotation = 0;
                materials.screen.map = tex;
                materials.screen.needsUpdate = true;
            });
        }
    });

    function animate() {
        requestAnimationFrame(animate);
        controls.update();
        renderer.render(scene, camera);
    }
}

// ==========================================
// LAPTOP INIT
// ==========================================
// ==========================================
// LAPTOP INIT
// ==========================================
export function initLaptop(containerId, initialTextureUrl = null) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const { scene, camera, renderer, controls } = createCommonScene(container);

    // Initial Camera Position
    const defaultCamPos = new THREE.Vector3(0, 9, 28);
    const expandedCamPos = new THREE.Vector3(0, 11, 28); // Zoom in slightly
    const defaultTarget = new THREE.Vector3(0, 0, 0);
    const expandedTarget = new THREE.Vector3(0, 0, 0); // Moved target up -> Model moves DOWN

    camera.position.copy(defaultCamPos);

    // Zoom Handler
    container.addEventListener('view-change', (e) => {
        const isExpanded = e.detail.mode === 'expanded';
        const targetPos = isExpanded ? expandedCamPos : defaultCamPos;
        const targetLook = isExpanded ? expandedTarget : defaultTarget;
        animateCamera(camera, controls, targetPos, targetLook);
    });

    // Create Loader Div
    const loaderDiv = document.createElement('div');
    loaderDiv.id = 'laptop-loader';
    loaderDiv.textContent = 'Loading 3D Model...';
    Object.assign(loaderDiv.style, {
        position: 'absolute',
        top: '0%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        fontSize: '1.2em',
        fontWeight: '300',
        color: '#ffffff',
        textAlign: 'center',
        zIndex: '10'
    });
    container.appendChild(loaderDiv);

    // Loader
    const rgbeLoader = new RGBELoader();

    // Load Env & Build
    const loadEnv = new Promise((resolve, reject) => {
        rgbeLoader.setPath('textures/').load('royal_esplanade_1k.hdr', (texture) => {
            texture.mapping = THREE.EquirectangularReflectionMapping;
            scene.environment = texture;
            resolve(texture);
        }, undefined, reject);
    });

    Promise.all([
        loadEnv,
        initialTextureUrl
            ? new THREE.TextureLoader().loadAsync(initialTextureUrl).then(t => { t.colorSpace = THREE.SRGBColorSpace; return t; })
            : createLaptopScreenTexture()
    ]).then(([env, screenTexture]) => {
        if (loaderDiv) loaderDiv.style.display = 'none';

        const laptopGroup = createLaptop(screenTexture);
        laptopGroup.rotation.y = -Math.PI / 6;
        scene.add(laptopGroup);

        setupLaptopInteraction(container, laptopGroup);

        // Capture reference to screen material for updates
        // The screen mesh is the 3rd child of the 2nd group (lidGroup) -> displayMesh
        // Structure: laptopGroup -> [baseGroup, lidGroup, hingeMesh]
        // lidGroup children: [shell, bezel, displayMesh, logo]
        const displayMesh = laptopGroup.children[1].children[2];

        container.addEventListener('update-texture', (e) => {
            const url = e.detail.url;
            if (url && displayMesh.material) {
                new THREE.TextureLoader().load(url, (tex) => {
                    tex.colorSpace = THREE.SRGBColorSpace;
                    displayMesh.material.map = tex;
                    displayMesh.material.needsUpdate = true;
                });
            }
        });

        animate();
    }).catch(err => {
        console.error('Laptop Load Error:', err);
        if (loaderDiv) loaderDiv.textContent = 'Error loading textures.';
    });

    function animate() {
        requestAnimationFrame(animate);
        controls.update();
        renderer.render(scene, camera);
    }
}


function setupMobileInteraction(container, camera, phoneGroup, materials) {
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();
    let isTransitioning = false;
    const clock = new THREE.Clock(); // Use a clock for delta time

    container.addEventListener('click', (event) => {
        if (isTransitioning) return;
        const rect = container.getBoundingClientRect();
        mouse.x = ((event.clientX - rect.left) / container.clientWidth) * 2 - 1;
        mouse.y = -((event.clientY - rect.top) / container.clientHeight) * 2 + 1;

        raycaster.setFromCamera(mouse, camera);
        const intersects = raycaster.intersectObjects(phoneGroup.children, true);

        if (intersects.length > 0) {
            // Trigger move on any model click
            container.dispatchEvent(new CustomEvent('mobile-move'));

            // Specifically check for icon click to trigger "app launch" visual
            const hit = intersects[0];
            if (hit.object.name === "PhoneBody" && hit.face && hit.face.materialIndex === 4) {
                if (materials.screen.map === materials.launcherTexture) {
                    const uv = hit.uv;
                    if (uv && uv.x >= 0.25 && uv.x <= 0.48 && uv.y >= 0.51 && uv.y <= 0.64) {
                        triggerAppLaunch();
                    }
                }
            } else {
                // Even if not icon, trigger a small feedback bump if it's the model
                triggerAppLaunch();
            }
        }
    });

    function triggerAppLaunch() {
        if (isTransitioning) return;
        isTransitioning = true;
        const startY = phoneGroup.position.y;
        const targetY = startY - 2;
        let t = 0;
        const duration = 0.8;

        function animateLaunch() {
            const dt = clock.getDelta();
            t += dt / duration;
            const ease = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;

            if (t < 1) {
                let currentY;
                if (t < 0.5) {
                    currentY = THREE.MathUtils.lerp(startY, targetY, t * 2);
                } else {
                    currentY = THREE.MathUtils.lerp(targetY, startY, (t - 0.5) * 2);
                }
                phoneGroup.position.y = currentY;

                if (t > 0.45 && materials.screen.map !== materials.appTexture) {
                    materials.screen.map = materials.appTexture;
                    materials.screen.needsUpdate = true;
                }
                requestAnimationFrame(animateLaunch);
            } else {
                phoneGroup.position.y = startY;
                materials.screen.map = materials.appTexture;
                isTransitioning = false;
            }
        }
        animateLaunch();
    }
}

function setupLaptopInteraction(container, laptopGroup) {
    // Simple click listener for laptop
    container.addEventListener('click', () => {
        container.dispatchEvent(new CustomEvent('laptop-move'));
    });
}


function animateCamera(camera, controls, targetPos, targetLookAt) {
    const startPos = camera.position.clone();
    const startLook = controls.target.clone();

    let startTime = null;
    const duration = 1000; // ms

    function step(timestamp) {
        if (!startTime) startTime = timestamp;
        const progress = (timestamp - startTime) / duration;

        if (progress < 1) {
            const ease = 1 - Math.pow(1 - progress, 3); // Cubic Out

            camera.position.lerpVectors(startPos, targetPos, ease);
            controls.target.lerpVectors(startLook, targetLookAt, ease);
            controls.update();

            requestAnimationFrame(step);
        } else {
            camera.position.copy(targetPos);
            controls.target.copy(targetLookAt);
            controls.update();
        }
    }
    requestAnimationFrame(step);
}

// ------------------------------------------
// REFACTORED HELPERS (Accepting args)
// ------------------------------------------

function createMaterials(materials, envMap) {
    // Define base materials
    materials.screen = new THREE.MeshStandardMaterial({
        map: materials.wallpaperTexture, metalness: 0.0, roughness: 0.1, emissive: 0x000000, emissiveIntensity: 0.0, name: "Screen Material"
    });
    materials.lens = new THREE.MeshStandardMaterial({ color: 0x000000, metalness: 0.0, roughness: 0.1, name: "Lens" });
    materials.innerLens = new THREE.MeshStandardMaterial({ color: 0x111111, metalness: 0.2, roughness: 0.0, name: "Inner Lens" });
    materials.lensRing = new THREE.MeshStandardMaterial({ color: 0xeeeeee, metalness: 1.0, roughness: 0.05, name: "Lens Ring" });
    materials.flash = new THREE.MeshStandardMaterial({ color: 0xffffe0, metalness: 0.0, roughness: 0.3, emissive: 0x555544, emissiveIntensity: 1.0, name: "Flash" });
    materials.ports = new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.3, roughness: 0.3, name: "Ports" });
    materials.antenna = new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.8, roughness: 0.5, name: "Antenna Line" });
    materials.speakerSlit = new THREE.MeshStandardMaterial({ color: 0x111111, metalness: 0.0, roughness: 0.5, name: "Speaker Slit" });
    materials.blackGlass = new THREE.MeshPhysicalMaterial({
        color: 0x000000, metalness: 0.1, roughness: 0.05, transmission: 0.1, thickness: 0.5, clearcoat: 1.0, clearcoatRoughness: 0.05, reflectivity: 0.9, name: "Black Glass Cover"
    });
    materials.transparentGlass = new THREE.MeshPhysicalMaterial({
        color: 0x000000, metalness: 0.0, roughness: 0.02, transmission: 0.95, thickness: 0.5, clearcoat: 1.0, clearcoatRoughness: 0.02, reflectivity: 0.5, ior: 1.5, transparent: true, opacity: 0.3, name: "Transparent Glass Cover"
    });
    materials.mirrorFinish = new THREE.MeshStandardMaterial({
        map: materials.mirrorPanelTexture, color: 0xffffff, metalness: 1.0, roughness: 0.05, name: "Mirror Finish"
    });

    materials.backShaderMaterial = new THREE.ShaderMaterial({
        uniforms: {
            tDiffuse: { value: materials.backTextureSilver },
            colorTint: { value: new THREE.Color(0xffffff) },
            envMap: { value: envMap }
        },
        vertexShader: `
            varying vec2 vUv;
            varying vec3 vNormal;
            varying vec3 vWorldPosition;
            void main() {
                vUv = uv;
                vNormal = normalize(normalMatrix * normal);
                vWorldPosition = (modelMatrix * vec4(position, 1.0)).xyz;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            uniform sampler2D tDiffuse;
            uniform vec3 colorTint;
            uniform samplerCube envMap;
            varying vec2 vUv;
            varying vec3 vNormal;
            varying vec3 vWorldPosition;
            void main() {
                vec4 texColor = texture2D(tDiffuse, vUv);
                vec3 I = normalize(vWorldPosition - cameraPosition);
                vec3 R = reflect(I, normalize(vNormal));
                vec4 envColor = textureCube(envMap, R);
                float metallicFactor = (vUv.y > 0.55) ? 0.95 : 0.8;
                vec3 finalColor = mix(texColor.rgb * colorTint, envColor.rgb, metallicFactor);
                gl_FragColor = vec4(finalColor, 1.0);
            }
        `,
        transparent: false,
        side: THREE.FrontSide
    });

    materials.silver_frame = new THREE.MeshStandardMaterial({ color: 0xb0b0b0, metalness: 1.0, roughness: 0.3, name: "Silver Frame" });
    materials.green_frame = new THREE.MeshStandardMaterial({ color: 0x2a403a, metalness: 1.0, roughness: 0.3, name: "Green Frame" });
    materials.purple_frame = new THREE.MeshStandardMaterial({ color: 0xa88ac8, metalness: 1.0, roughness: 0.3, name: "Purple Frame" });
}

function createPhone(materials) {
    const phoneGroup = new THREE.Group();
    const backMaterial = new THREE.MeshStandardMaterial({
        map: materials.backTextureSilver, metalness: 0.8, roughness: 0.3, name: "Back Panel with Text"
    });

    materials.phoneBodyMaterials = [
        materials.silver_frame, materials.silver_frame, materials.silver_frame, materials.silver_frame, materials.screen, backMaterial
    ];

    const phoneHeight = 16.2;
    const phoneWidth = 7.51;
    const phoneDepth = 0.865;
    const cornerRadius = 0.4;

    const bodyGeom = new RoundedBoxGeometry(phoneWidth, phoneHeight, phoneDepth, 8, cornerRadius);
    const body = new THREE.Mesh(bodyGeom, materials.phoneBodyMaterials);
    body.name = "PhoneBody";
    phoneGroup.add(body);

    const cameraGroup = createCameraModule(materials);
    cameraGroup.position.set(phoneWidth * 0.22, phoneHeight * 0.30, -phoneDepth / 2);
    cameraGroup.rotation.z = -Math.PI / 2;
    phoneGroup.add(cameraGroup);

    // Buttons
    const buttonDepth = 0.05, buttonWidth = 0.2, buttonX = phoneWidth / 2;
    const powerBtn = new THREE.Mesh(new RoundedBoxGeometry(buttonDepth, 0.8, buttonWidth, 2, 0.05), materials.silver_frame);
    powerBtn.name = "PowerButton";
    powerBtn.position.set(buttonX, 2, 0);
    phoneGroup.add(powerBtn);

    const volBtn = new THREE.Mesh(new RoundedBoxGeometry(buttonDepth, 1.8, buttonWidth, 2, 0.05), materials.silver_frame);
    volBtn.name = "VolumeButton";
    volBtn.position.set(buttonX, 4, 0);
    phoneGroup.add(volBtn);

    // Bottom Ports
    const bottomY = -phoneHeight / 2;

    // SIM Tray
    const simTray = new THREE.Mesh(new RoundedBoxGeometry(1.3, 0.045, 0.13, 8, 0.0225), materials.silver_frame);
    simTray.name = "SIMTray";
    simTray.position.set(-2.5, bottomY, 0);
    phoneGroup.add(simTray);

    const ejectorHoleGroup = new THREE.Group();
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 8, 24), materials.silver_frame);
    rim.name = "EjectorRim";
    ejectorHoleGroup.add(rim);
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.16, 16), materials.ports);
    hole.rotation.x = Math.PI / 2;
    ejectorHoleGroup.add(hole);
    ejectorHoleGroup.position.set(-3.05, bottomY - 0.05, 0);
    ejectorHoleGroup.rotation.x = Math.PI / 2;
    phoneGroup.add(ejectorHoleGroup);

    // USB-C
    const usbCPort = new THREE.Mesh(new RoundedBoxGeometry(0.75, 0.055, 0.32, 20, 0.0275), materials.ports);
    usbCPort.name = "USBCPort";
    usbCPort.position.set(-0.1, bottomY, 0);
    phoneGroup.add(usbCPort);

    // Speaker Grille
    const speakerStartX = 1.5;
    for (let i = 0; i < 4; i++) {
        const dot = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.2, 20), materials.speakerSlit);
        dot.rotation.x = Math.PI / 2;
        dot.position.set(speakerStartX + (i * 0.24), bottomY, 0);
        phoneGroup.add(dot);
    }

    // Top Holes
    const topY = phoneHeight / 2;
    const topHole1 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.2, 20), materials.ports);
    topHole1.position.set(1.9, topY - 0.09, 0);
    phoneGroup.add(topHole1);
    const topHole2 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.2, 20), materials.ports);
    topHole2.position.set(2.5, topY - 0.09, 0);
    phoneGroup.add(topHole2);
    const ovalShape = new THREE.Mesh(new RoundedBoxGeometry(0.1, 0.001, 0.2, 20, 0.0005), materials.ports);
    ovalShape.position.set(-0.8, topY, 0);
    ovalShape.rotation.y = Math.PI / 2;
    phoneGroup.add(ovalShape);

    return phoneGroup;
}

function createCameraModule(materials) {
    const group = new THREE.Group();
    const lensRadius = 0.8;
    const lensSeparation = 2.2;
    const mirrorPanel = new THREE.Mesh(new RoundedBoxGeometry(4.5, 6.8, 0.05, 8, 0.3), materials.mirrorFinish);
    mirrorPanel.position.set(0, -1.6, 0.02);
    group.add(mirrorPanel);

    group.add(createCameraLens(-lensSeparation / 2, 0.5, lensRadius, -0.01, materials));
    group.add(createCameraLens(lensSeparation / 2, 0.5, lensRadius, -0.01, materials));
    group.add(sensor(lensSeparation / 2, 0.5, lensRadius, -0.01, materials));

    return group;
}

function createCameraLens(x, y, r, d, materials) {
    const lg = new THREE.Group();
    const torus = new THREE.Mesh(new THREE.TorusGeometry(r, 0.1, 16, 64), materials.lensRing);
    torus.position.z = d / 2;
    lg.add(torus);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.9, r * 0.9, 0.01, 64), materials.lens);
    glass.rotation.x = Math.PI / 2;
    glass.position.z = d / 2 - 0.01;
    lg.add(glass);
    const innerLens = new THREE.Mesh(new THREE.SphereGeometry(r * 0.2, 32, 32), materials.innerLens);
    innerLens.position.z = d / 2 - 0.05;
    lg.add(innerLens);
    const glassCover = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.05, r * 1.05, 0.02, 64), materials.blackGlass);
    glassCover.rotation.x = Math.PI / 2;
    glassCover.position.z = d / 2 - 0.1;
    lg.add(glassCover);
    lg.position.set(x, y, d / 2);
    return lg;
}

function sensor(x, y, r, d, materials) {
    const lg = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.05, 16, 64), materials.lensRing);
    ring.position.z = d / 2;
    lg.add(ring);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.9, r * 0.9, 0.01, 64), materials.lens);
    glass.rotation.x = Math.PI / 2;
    glass.position.z = d / 2 - 0.01;
    lg.add(glass);
    const f1 = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 32), materials.flash);
    f1.rotation.x = Math.PI / 2;
    f1.position.set(0.29, 0, d / 2 - 0.071);
    lg.add(f1);
    const f2 = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 32), materials.flash);
    f2.rotation.x = Math.PI / 2;
    f2.position.set(-0.29, 0, d / 2 - 0.071);
    lg.add(f2);
    const cover = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.02, 64), materials.transparentGlass);
    cover.rotation.x = Math.PI / 2;
    cover.position.z = d / 2 - 0.1;
    lg.add(cover);
    lg.position.set(x - 1.1, y - 1.6, d / 2);
    return lg;
}

// --- Laptop Code ---

const LAPTOP_CONFIG = {
    width: 14,
    depth: 9.5,
    thickness: 0.6,
    screenThickness: 0.25,
    colorChassis: 0x999999, // Silver/Aluminium
    colorDarkChassis: 0x222222,
    colorKeyboardBase: 0x111111,
    openAngle: Math.PI / 1.8 // Default open angle
};

function createLaptop(screenTexture) {
    const laptopGroup = new THREE.Group();

    // --- Materials ---
    const aluminiumMaterial = new THREE.MeshStandardMaterial({
        color: LAPTOP_CONFIG.colorChassis,
        roughness: 0.3,
        metalness: 0.8,
    });

    const screenBorderMaterial = new THREE.MeshStandardMaterial({
        color: 0x050505,
        roughness: 0.2,
        metalness: 0.5
    });

    const keyboardSurfaceMaterial = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: createKeyboardTexture(),
        roughness: 0.7,
        metalness: 0.1
    });

    const trackpadMaterial = new THREE.MeshStandardMaterial({
        color: 0x888888,
        roughness: 0.2,
        metalness: 0.6
    });

    const logoMaterial = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.1,
        metalness: 1.0,
        map: createHPLogoTexture()
    });

    const screenContentMaterial = new THREE.MeshBasicMaterial({
        map: screenTexture
    });

    const portsMaterial = new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.3, roughness: 0.3 });


    // 1. BASE UNIT
    const baseGroup = new THREE.Group();
    laptopGroup.add(baseGroup);

    // Main Chassis Block
    const chassisGeo = new RoundedBoxGeometry(LAPTOP_CONFIG.width, LAPTOP_CONFIG.thickness, LAPTOP_CONFIG.depth, 4, 0.1);
    const chassisMesh = new THREE.Mesh(chassisGeo, aluminiumMaterial);
    chassisMesh.castShadow = true;
    chassisMesh.receiveShadow = true;
    baseGroup.add(chassisMesh);

    // Keyboard Well
    const wellWidth = LAPTOP_CONFIG.width * 0.9;
    const wellDepth = LAPTOP_CONFIG.depth * 0.45;
    const wellGeo = new THREE.PlaneGeometry(wellWidth, wellDepth);
    const keyboardMesh = new THREE.Mesh(wellGeo, keyboardSurfaceMaterial);
    keyboardMesh.rotation.x = -Math.PI / 2;
    keyboardMesh.position.y = LAPTOP_CONFIG.thickness / 2 + 0.001;
    keyboardMesh.position.z = -1;
    baseGroup.add(keyboardMesh);

    // Trackpad
    const trackpadGeo = new THREE.PlaneGeometry(4, 2.5);
    const trackpadMesh = new THREE.Mesh(trackpadGeo, trackpadMaterial);
    trackpadMesh.rotation.x = -Math.PI / 2;
    trackpadMesh.position.y = LAPTOP_CONFIG.thickness / 2 + 0.002;
    trackpadMesh.position.z = 2.5;
    baseGroup.add(trackpadMesh);

    // Rubber feet
    const footGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.05, 16);
    const footMat = new THREE.MeshStandardMaterial({ color: 0x111111 });
    const positions = [[-6, -4], [6, -4], [-6, 4], [6, 4]];
    positions.forEach(pos => {
        const foot = new THREE.Mesh(footGeo, footMat);
        foot.position.set(pos[0], -LAPTOP_CONFIG.thickness / 2, pos[1]);
        baseGroup.add(foot);
    });

    // 2. SCREEN LID
    const lidGroup = new THREE.Group();
    lidGroup.position.y = LAPTOP_CONFIG.thickness / 2;
    lidGroup.position.z = -LAPTOP_CONFIG.depth / 2 + 0.2;
    laptopGroup.add(lidGroup);

    // Lid Shell
    const lidShellGeo = new RoundedBoxGeometry(LAPTOP_CONFIG.width, LAPTOP_CONFIG.screenThickness, LAPTOP_CONFIG.depth, 4, 0.05);
    lidShellGeo.translate(0, LAPTOP_CONFIG.screenThickness / 2, LAPTOP_CONFIG.depth / 2 - 0.2);

    const lidShell = new THREE.Mesh(lidShellGeo, aluminiumMaterial);
    lidGroup.add(lidShell);

    // Bezel
    const bezelWidth = LAPTOP_CONFIG.width - 0.2;
    const bezelHeight = LAPTOP_CONFIG.depth - 0.4;
    const bezelGeo = new THREE.PlaneGeometry(bezelWidth, bezelHeight);
    const bezelMesh = new THREE.Mesh(bezelGeo, screenBorderMaterial);
    bezelMesh.position.y = -0.01;
    bezelMesh.position.z = LAPTOP_CONFIG.depth / 2 - 0.2;
    bezelMesh.rotation.x = Math.PI / 2;
    lidGroup.add(bezelMesh);

    // Display Panel - Increased height to reduce black bars
    const displayW = bezelWidth - 0.2; // wider 
    const displayH = bezelHeight - 0.2; // taller
    const displayGeo = new THREE.PlaneGeometry(displayW, displayH);
    const displayMesh = new THREE.Mesh(displayGeo, screenContentMaterial);
    displayMesh.rotation.x = Math.PI / 2;
    displayMesh.position.y = -0.02;
    displayMesh.position.z = LAPTOP_CONFIG.depth / 2 - 0.2;
    lidGroup.add(displayMesh);

    // HP Logo
    const logoGeo = new THREE.CircleGeometry(0.8, 32);
    const logoMesh = new THREE.Mesh(logoGeo, logoMaterial);
    logoMesh.rotation.x = -Math.PI / 2;
    logoMesh.rotation.z = Math.PI;
    logoMesh.position.y = LAPTOP_CONFIG.screenThickness + 0.01;
    logoMesh.position.z = LAPTOP_CONFIG.depth / 2 - 0.2;
    lidGroup.add(logoMesh);

    // 3. HINGE
    const hingeGeo = new THREE.CylinderGeometry(0.25, 0.25, LAPTOP_CONFIG.width - 2, 32);
    const hingeMesh = new THREE.Mesh(hingeGeo, aluminiumMaterial);
    hingeMesh.rotation.z = Math.PI / 2;
    hingeMesh.position.set(0, LAPTOP_CONFIG.thickness / 2, -LAPTOP_CONFIG.depth / 2 + 0.2);
    laptopGroup.add(hingeMesh);

    // Set initial angle
    lidGroup.rotation.x = -LAPTOP_CONFIG.openAngle;

    return laptopGroup;
}

// ----------------------------------------------------
// TEXTURE GENERATORS (Remaining functions)
// ----------------------------------------------------

function createLauncherTexture() {
    return new Promise((resolve) => {
        const canvas = document.createElement('canvas');
        canvas.width = 1080;
        canvas.height = 2412;
        const ctx = canvas.getContext('2d');

        // Black background
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Draw 4 Icons
        const iconSize = 200;
        const gap = 80;
        const startX = (canvas.width - (2 * iconSize + gap)) / 2;
        const startY = canvas.height / 2 - iconSize - gap;

        const icons = [
            { color: '#FF5733', label: 'Music' },
            { color: '#33FF57', label: 'Maps' },
            { color: '#3357FF', label: 'Mail' },
            { color: '#F3FF33', label: 'Photos' }
        ];

        icons.forEach((icon, index) => {
            const col = index % 2;
            const row = Math.floor(index / 2);
            const x = startX + col * (iconSize + gap);
            const y = startY + row * (iconSize + gap);

            // Icon shape
            ctx.fillStyle = icon.color;
            ctx.beginPath();
            ctx.roundRect(x, y, iconSize, iconSize, 40);
            ctx.fill();

            // Icon Label
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 30px Inter, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(icon.label, x + iconSize / 2, y + iconSize + 50);
        });

        // Time
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 180px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('12:45', canvas.width / 2, canvas.height * 0.25);

        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        resolve(texture);
    });
}

function createWallpaperTexture() {
    return new Promise((resolve) => {
        const img = new Image();
        img.src = 'images/wallpaper3.png';
        img.crossOrigin = 'Anonymous';

        img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = 1080;
            canvas.height = 2412;
            const ctx = canvas.getContext('2d');

            const scaleCover = Math.max(canvas.width / img.width, canvas.height / img.height);
            const scale = scaleCover * 0.98; // Reduced from 1.0 to shrink the image and reduce height
            const x = (canvas.width / 2) - (img.width / 2) * scale;
            const y = (canvas.height / 2) - (img.height / 2) * scale;

            ctx.fillStyle = '#000000';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, x, y, img.width * scale, img.height * scale);

            // Punch hole
            const punchX = canvas.width / 2;
            const punchY = canvas.height * 0.001;
            ctx.beginPath();
            ctx.arc(punchX, punchY, 20, 0, Math.PI * 2);
            ctx.fillStyle = '#000000';
            ctx.fill();

            const texture = new THREE.CanvasTexture(canvas);
            texture.colorSpace = THREE.SRGBColorSpace;
            resolve(texture);
        };

        img.onerror = () => {
            console.warn("Wallpaper image failed to load, falling back to black");
            const canvas = document.createElement('canvas');
            canvas.width = 1080;
            canvas.height = 2412;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#1a1a1a';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            const texture = new THREE.CanvasTexture(canvas);
            texture.colorSpace = THREE.SRGBColorSpace;
            resolve(texture);
        };
    });
}

function createAppTexture() {
    return new Promise((resolve) => {
        const img = new Image();
        img.src = './playbook/phnsecond.png';
        img.crossOrigin = 'Anonymous';

        const drawPunchHole = (ctx, width, height) => {
            const punchHoleX = width / 2;
            const punchHoleY = height * 0.001;
            const punchHoleRadius = 20;
            ctx.beginPath();
            ctx.arc(punchHoleX, punchHoleY, punchHoleRadius, 0, Math.PI * 2);
            ctx.fillStyle = '#000000';
            ctx.fill();
        };

        img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = 1080;
            canvas.height = 2412;
            const ctx = canvas.getContext('2d');
            const scaleCover = Math.max(canvas.width / img.width, canvas.height / img.height);
            const scale = scaleCover * 0.95;
            const x = (canvas.width / 2) - (img.width / 2) * scale;
            const y = (canvas.height / 2) - (img.height / 2) * scale;

            ctx.fillStyle = '#000000';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, x, y, img.width * scale, img.height * scale);
            drawPunchHole(ctx, canvas.width, canvas.height);

            const texture = new THREE.CanvasTexture(canvas);
            texture.colorSpace = THREE.SRGBColorSpace;
            resolve(texture);
        };

        img.onerror = () => {
            console.warn("Screen image failed to load");
            const canvas = document.createElement('canvas');
            canvas.width = 1080;
            canvas.height = 2412;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#000000';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            drawPunchHole(ctx, canvas.width, canvas.height);
            const texture = new THREE.CanvasTexture(canvas);
            texture.colorSpace = THREE.SRGBColorSpace;
            resolve(texture);
        };
    });
}

function createMirrorPanelTexture(config = {}) {
    const defaults = {
        topText: { text: '50 MP', x: 0.5, y: 0.80, rotation: 90, fontSize: 25, color: '#666666' },
        secondaryText: { text: 'AI CAMOIS', x: 0.47, y: 0.80, rotation: 90, fontSize: 14, color: '#888888' }
    };
    const topText = { ...defaults.topText, ...config.topText };
    const secondaryText = { ...defaults.secondaryText, ...config.secondaryText };

    return new Promise((resolve) => {
        const canvas = document.createElement('canvas');
        canvas.width = 600;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#e8e8e8';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.save();
        ctx.translate(canvas.width * topText.x, canvas.height * topText.y);
        ctx.rotate((topText.rotation * Math.PI) / 180);
        ctx.font = `bold ${topText.fontSize}px Arial, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = topText.color;
        ctx.fillText(topText.text, 0, 0);
        ctx.restore();

        ctx.save();
        ctx.translate(canvas.width * secondaryText.x, canvas.height * secondaryText.y);
        ctx.rotate((secondaryText.rotation * Math.PI) / 180);
        ctx.font = `${secondaryText.fontSize}px Arial, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#b8b8b8';
        ctx.fillText(secondaryText.text, 1, 1);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(secondaryText.text, -1, -1);
        ctx.fillStyle = secondaryText.color;
        ctx.fillText(secondaryText.text, 0, 0);
        ctx.restore();

        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        resolve(texture);
    });
}

function createBackTexture(colorVariant, config = {}) {
    const defaults = {
        realmeText: { text: 'realme', x: 0.15, y: 0.85, rotation: - 90, fontSize: 80 }
    };
    const realmeText = { ...defaults.realmeText, ...config.realmeText };

    return new Promise((resolve) => {
        const canvas = document.createElement('canvas');
        canvas.width = 1024;
        canvas.height = 2048;
        const ctx = canvas.getContext('2d');
        let topColor, bottomColor, textColor;

        if (colorVariant === 'silver') {
            topColor = '#e0e0e0'; bottomColor = '#e0e0e0'; textColor = '#444444';
        } else if (colorVariant === 'green') {
            topColor = '#3a4a40'; bottomColor = '#3a4a40'; textColor = '#ffffff';
        } else {
            topColor = '#a88ac8'; bottomColor = '#a88ac8'; textColor = '#e0d0f0';
        }
        const finalTextColor = realmeText.color || textColor;
        const mirrorHeight = canvas.height * 0.45;

        if (colorVariant === 'purple') {
            const mirrorGradient = ctx.createLinearGradient(0, 0, canvas.width, mirrorHeight);
            mirrorGradient.addColorStop(0, '#a88ac8');
            mirrorGradient.addColorStop(0.5, '#a88ac8');
            mirrorGradient.addColorStop(1, '#a88ac8');
            ctx.fillStyle = mirrorGradient;
            ctx.fillRect(0, 0, canvas.width, mirrorHeight);
            const matteGradient = ctx.createLinearGradient(0, mirrorHeight, canvas.width, canvas.height);
            matteGradient.addColorStop(0, '#a88ac8');
            matteGradient.addColorStop(0.5, '#a88ac8');
            matteGradient.addColorStop(1, '#a88ac8');
            ctx.fillStyle = matteGradient;
            ctx.fillRect(0, mirrorHeight, canvas.width, canvas.height - mirrorHeight);
        } else {
            ctx.fillStyle = topColor;
            ctx.fillRect(0, 0, canvas.width, mirrorHeight);
            ctx.fillStyle = bottomColor;
            ctx.fillRect(0, mirrorHeight, canvas.width, canvas.height - mirrorHeight);
        }

        ctx.save();
        ctx.translate(canvas.width * realmeText.x, canvas.height * realmeText.y);
        ctx.rotate((realmeText.rotation * Math.PI) / 180);
        ctx.font = `bold ${realmeText.fontSize}px Inter, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        if (colorVariant === 'silver') ctx.fillStyle = '#888888';
        else if (colorVariant === 'green') ctx.fillStyle = '#0a1a10';
        else ctx.fillStyle = '#d8b8f8';
        ctx.fillText(realmeText.text, 2, 2);

        if (colorVariant === 'silver') ctx.fillStyle = '#e8e8e8';
        else if (colorVariant === 'green') ctx.fillStyle = '#3a4a40';
        else ctx.fillStyle = '#d8b8f8';
        ctx.fillText(realmeText.text, -2, -2);

        if (colorVariant === 'silver') ctx.fillStyle = '#a0a0a0';
        else if (colorVariant === 'green') ctx.fillStyle = '#1a2a20';
        else ctx.fillStyle = '#d8b8f8';
        ctx.fillText(realmeText.text, 0, 0);
        ctx.restore();

        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        resolve(texture);
    });
}

// --- Laptop Code ---





function createKeyboardTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(0, 0, 1024, 512);

    const rows = [
        ['Esc', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12', 'PrtSc', 'Del'],
        ['`', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', 'Back'],
        ['Tab', 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', '[', ']', '\\'],
        ['Caps', 'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ';', '\'', 'Enter'],
        ['Shift', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', ',', '.', '/', 'Shift'],
        ['Ctrl', 'Fn', 'Win', 'Alt', 'Space', 'Alt', 'Ctrl', '<', '^', '>']
    ];

    const startX = 20;
    const startY = 20;
    const keyWidthStandard = 60;
    const keyHeight = 60;
    const gap = 8;

    ctx.font = 'bold 20px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    let currentY = startY;

    rows.forEach((row) => {
        let currentX = startX;
        row.forEach((key) => {
            let w = keyWidthStandard;
            if (key === 'Space') w = 350;
            else if (key === 'Shift') w = 100;
            else if (key === 'Enter') w = 110;
            else if (key === 'Back') w = 100;
            else if (key === 'Tab') w = 90;
            else if (key === 'Caps') w = 100;

            ctx.fillStyle = '#050505';
            ctx.beginPath();
            ctx.roundRect(currentX, currentY, w, keyHeight, 5);
            ctx.fill();
            ctx.strokeStyle = '#333';
            ctx.lineWidth = 1;
            ctx.stroke();

            ctx.fillStyle = '#ffffff';
            let displayKey = key;
            if (key === 'Win') displayKey = '❖';
            if (key === '^') displayKey = '▲';
            if (key === '<') displayKey = '◀';
            if (key === '>') displayKey = '▶';
            ctx.fillText(displayKey, currentX + w / 2, currentY + keyHeight / 2);

            currentX += w + gap;
        });
        currentY += keyHeight + gap;
    });

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 16;
    return texture;
}

function createLaptopScreenTexture() {
    return new Promise((resolve) => {
        const img = new Image();
        img.src = 'images/laptopimg.png';
        img.crossOrigin = 'Anonymous';

        img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = 1920;
            canvas.height = 1200;
            const ctx = canvas.getContext('2d');

            // Draw background to cover any gaps
            ctx.fillStyle = '#000000';
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            const scaleCover = Math.max(canvas.width / img.width, canvas.height / img.height);
            const scale = scaleCover;
            const x = (canvas.width / 2) - (img.width / 2) * scale;
            const y = 0; // Top aligned to ensure visibility of icons

            ctx.drawImage(img, x, y, img.width * scale, img.height * scale);

            const texture = new THREE.CanvasTexture(canvas);
            texture.colorSpace = THREE.SRGBColorSpace;
            resolve(texture);
        };

        img.onerror = () => {
            console.warn("Laptop screen image failed to load, falling back to gradient");
            const canvas = document.createElement('canvas');
            canvas.width = 1024;
            canvas.height = 640;
            const ctx = canvas.getContext('2d');
            const grad = ctx.createLinearGradient(0, 0, 1024, 640);
            grad.addColorStop(0, '#0f2027');
            grad.addColorStop(0.5, '#203a43');
            grad.addColorStop(1, '#2c5364');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, 1024, 640);
            const texture = new THREE.CanvasTexture(canvas);
            texture.colorSpace = THREE.SRGBColorSpace;
            resolve(texture);
        };
    });
}

function createHPLogoTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#a0a0a0';
    ctx.fillRect(0, 0, 512, 512);

    ctx.translate(256, 256);
    ctx.fillStyle = '#e0e0e0';
    ctx.beginPath();
    ctx.arc(0, 0, 80, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#444';
    ctx.font = 'italic bold 100px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('hp', 0, -5);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
}

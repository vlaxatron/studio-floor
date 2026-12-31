import {
  areas,
  rowZ,
  spots,
  desk,
  route,
  redirect,
  advance,
  nextStop,
  passingOffsets,
} from "./walk.mjs";
import gl4 from "../models/kitchenCoffeeMachine.glb";
import gl5 from "../models/books.glb";
import gl6 from "../models/lampRoundTable.glb";
import gl7 from "../models/radio.glb";
import gl8 from "../models/plantSmall3.glb";
import gl9 from "../models/stoolBar.glb";
import gl10 from "../models/televisionVintage.glb";
import gl11 from "../models/speakerSmall.glb";
import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import plant from "../models/pottedPlant.glb";
import sprout from "../models/plantSmall1.glb";
import sofa from "../models/loungeDesignSofa.glb";
import shelves from "../models/bookcaseOpen.glb";
export async function studio(container, badges, pick, updatePlace) {
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-9, 9, 7, -7, 0.1, 200),
    ren = new T.WebGLRenderer({ alpha: true, antialias: true });
  const canvas = ren.domElement;
  container.append(canvas);
  ren.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  ren.shadowMap.enabled = true;
  ren.shadowMap.type = T.PCFSoftShadowMap;
  const controls = new OrbitControls(cam, canvas);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.17;
  controls.minPolarAngle = 0.36;
  controls.maxPolarAngle = 1.28;
  controls.minZoom = 0.58;
  controls.maxZoom = 3.6;
  const sun = new T.DirectionalLight(0xfff2d9, 2.25),
    sky = new T.HemisphereLight(0xfff9f0, 0xd9dbec, 1.75),
    rim = new T.DirectionalLight(0xffe1b4, 1);
  sun.position.set(5, 12, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -14,
    right: 14,
    top: 11,
    bottom: -11,
    near: 0.5,
    far: 45,
  });
  sun.shadow.normalBias = 0.018;
  sun.shadow.bias = -0.0002;
  rim.position.set(-3, 5, -6);
  scene.add(sky, sun, rim);
  const loader = new GLTFLoader(),
    models = await Promise.all(
      [
        plant,
        sprout,
        sofa,
        shelves,
        gl4,
        gl5,
        gl6,
        gl7,
        gl8,
        gl9,
        gl10,
        gl11,
      ].map(
        async (str) =>
          (
            await loader.parseAsync(
              Uint8Array.from(atob(str), (c) => c.charCodeAt(0)).buffer,
              "",
            )
          ).scene,
      ),
    );
  const geo = new Map(),
    materials = new Map(),
    ink = "#253842",
    oak = "#d79257",
    cream = "#fff0d7",
    mint = "#8ec4b2",
    rust = "#e96939";
  function group(parent, x = 0, y = 0, z = 0) {
    const g = new T.Group();
    parent.add(g);
    g.position.set(x, y, z);
    return g;
  }
  function mat(color) {
    if (typeof color !== "string") return color;
    if (!materials.has(color))
      materials.set(
        color,
        color[0] === "!"
          ? new T.MeshBasicMaterial({ color: color.slice(1) })
          : new T.MeshStandardMaterial({ color, roughness: 0.78 }),
      );
    return materials.get(color);
  }
  function mesh(p, geometry, color, x, y, z) {
    let m = new T.Mesh(geometry, mat(color));
    m.position.set(x, y, z);
    m.receiveShadow = true;
    m.castShadow = !m.material.isMeshBasicMaterial;
    p.add(m);
    return m;
  }
  function box(p, x, y, z, w, h, d, c, r = 0) {
    const key = [w, h, d, r].join();
    if (!geo.has(key))
      geo.set(
        key,
        r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d),
      );
    return mesh(p, geo.get(key), c, x, y, z);
  }
  const cylG = new T.CylinderGeometry(1, 1, 1, 18),
    orbG = new T.SphereGeometry(1, 24, 14);
  function cyl(p, x, y, z, r, h, c) {
    const m = mesh(p, cylG, c, x, y, z);
    m.scale.set(r, h, r);
    return m;
  }
  function ball(p, x, y, z, r, c) {
    const m = mesh(p, orbG, c, x, y, z);
    m.scale.setScalar(r);
    return m;
  }
  function asset(p, i, x, y, z, size, rot = 0) {
    let g = group(p, x, y, z),
      obj = models[i].clone(),
      b = new T.Box3().setFromObject(obj),
      center = b.getCenter(new T.Vector3()),
      dim = b.getSize(new T.Vector3());
    obj.position.sub(new T.Vector3(center.x, b.min.y, center.z));
    g.add(obj);
    g.scale.setScalar(size / (i === 2 ? dim.x : dim.y));
    g.rotation.y = rot;
    obj.traverse((m) => {
      if (m.isMesh) {
        m.castShadow = m.receiveShadow = true;
        m.material = mat(
          {
            wood: oak,
            woodDark: "#8d5333",
            plant: "#44996c",
            carpetBlue: rust,
            metal: ink,
            metalMedium: "#688489",
            metalDark: "#273441",
            carpet: "#da8348",
            carpetDarker: "#ef7454",
            lamp: "!#ffce7a",
          }[m.material.name] || cream,
        );
      }
    });
    return g;
  }
  function texture(draw, w = 512, h = 256) {
    const can = document.createElement("canvas");
    can.width = w;
    can.height = h;
    draw(can.getContext("2d"));
    const t = new T.CanvasTexture(can);
    t.colorSpace = T.SRGBColorSpace;
    return t;
  }
  const shadow = texture(
    (c) => {
      let g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
      g.addColorStop(0, "#1e242bcc");
      g.addColorStop(0.52, "#26242b77");
      g.addColorStop(1, "#28242a00");
      c.fillStyle = g;
      c.fillRect(0, 0, 256, 256);
    },
    256,
    256,
  );
  const plane = new T.PlaneGeometry(1, 1),
    shade = new T.MeshBasicMaterial({
      map: shadow,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
    });
  function ao(p, x, y, z, w, d) {
    let m = mesh(p, plane, shade, x, y, z);
    m.rotation.x = -Math.PI / 2;
    m.scale.set(w, d, 1);
    return m;
  }
  function print(p, x, y, z, w, d, t) {
    let m = mesh(p, plane, t, x, y, z);
    m.scale.set(w, d, 1);
    return m;
  }
  const sign = new T.MeshBasicMaterial({
    map: texture((c) => {
      c.fillStyle = "#192f39";
      c.fillRect(0, 0, 512, 256);
      c.fillStyle = "#ff7846";
      c.beginPath();
      c.arc(96, 88, 44, 0, 7);
      c.fill();
      c.fillStyle = "#fff4e0";
      c.font = "bold 66px Helvetica,Arial";
      c.fillText("STUDIO", 168, 111);
      c.fillText("FLOOR", 168, 181);
      c.fillRect(52, 150, 88, 10);
      c.fillRect(52, 178, 88, 10);
    }),
  });
  const windows = [false, true, false, true].map(
    (dark, side) =>
      new T.MeshBasicMaterial({
        map: texture((c) => {
          let g = c.createLinearGradient(0, 0, 0, 256);
          g.addColorStop(0, dark ? "#263256" : "#71c8db");
          g.addColorStop(1, dark ? "#dc8091" : "#fff1bd");
          c.fillStyle = g;
          c.fillRect(0, 0, 512, 256);
          c.fillStyle = "#fff3c5";
          c.beginPath();
          if (side < 2) {
            c.arc(370, 78, 37, 0, 7);
            c.fill();
          }
          for (let k = 0; k < 2; k++)
            for (let i = 0; i < 25; i++) {
              let y = 140 + k * 55 + Math.sin(i * 15 + k + side) * 31;
              c.fillStyle = dark
                ? ["#485072", "#293551"][k]
                : ["#8abeca", "#6395a4"][k];
              c.fillRect(i * 24, y, 26, 160);
              c.fillStyle = dark ? "#ffd08a" : "#bee1df";
              for (let j = 0; j < 4; j++)
                c.fillRect(i * 24 + 5, y + 9 + j * 16, 9, 4);
            }
        }),
      }),
  );
  const screens = [false, true].map(
    (lit) =>
      new T.MeshBasicMaterial({
        map: texture((c) => {
          c.fillStyle = lit ? "#123345" : "#304350";
          c.fillRect(0, 0, 512, 256);
          for (let i = 0; i < 3; i++) {
            c.fillStyle = ["#ff7b48", "#ffd265", "#58eebb"][i];
            c.beginPath();
            c.arc(28 + i * 25, 24, 7, 0, 7);
            c.fill();
          }
          if (!lit) {
            c.fillStyle = "#9cbac0";
            c.font = "bold 58px monospace";
            c.fillText(">_", 215, 148);
            return;
          }
          for (let j = 0; j < 8; j++) {
            c.fillStyle = ["#4ce7bf", "#ffb066", "#8fc9ff"][j % 3];
            c.fillRect(
              30 + (j % 3) * 25,
              57 + j * 24,
              65 + ((j * 51) % 240),
              10,
            );
          }
        }),
      }),
  );
  let floor,
    panes = [],
    units = [],
    key = "",
    night = false,
    depth = 9,
    span = 12,
    selected = null;
  const warm = new T.PointLight(0xff9342, 0, 10);
  scene.add(warm);
  function light(n) {
    night = n;
    sun.intensity = n ? 0.42 : 2.14;
    sky.intensity = n ? 0.84 : 1.72;
    sky.color.set(n ? "#94baff" : "#fffaf3");
    rim.intensity = n ? 1.42 : 0.78;
    warm.intensity = n ? 23 : 0;
    panes.forEach((p, i) => (p.material = windows[+n + 2 * i]));
    dirty = true;
  }
  const signs = areas.map(
    (label, i) =>
      new T.MeshBasicMaterial({
        map: texture((c) => {
          c.fillStyle = ["#ad4e2f", "#185953", "#49406e"][i];
          c.fillRect(0, 0, 512, 256);
          c.fillStyle = "#fff8df";
          c.textAlign = "center";
          c.font = "bold 82px Helvetica";
          if (i === 1) {
            c.font = "bold 70px Helvetica";
            c.fillText("READING", 256, 112);
            c.fillText("NOOK", 256, 191);
          } else {
            c.fillText(label.toUpperCase(), 256, 162);
            c.fillRect(185, 194, 142, 7);
          }
        }),
      }),
  );
  function recreation() {
    // The strip in front of each bay stays clear as a cross-aisle.
    for (let i = 0; i < 3; i++) {
      const z = rowZ(i),
        g = group(floor, -4.6, 0.05, z),
        colors = ["#db9562", "#4b9889", "#8881bf"];
      box(g, 0, 0.012, 0, 7, 0.04, 3.05, cream, 0.018);
      box(g, 0, 0.038, 0, 6.84, 0.02, 2.89, colors[i]);
      const wall = group(floor, -8.32, 2.62, z - 0.12);
      wall.rotation.y = Math.PI / 2;
      box(wall, 0, 0, 0, 3, 1.47, 0.08, cream, 0.04);
      print(wall, 0, 0, 0.047, 2.87, 1.37, signs[i]);
    }
    // Coffee cart, brass foot rail and two stools.
    const bar = group(floor, -4.85, 0.1, rowZ(0) - 1.02);
    box(bar, 0, 0.52, 0, 4.8, 1.03, 0.84, ink, 0.06);
    for (let k = -13; k <= 13; k++)
      box(bar, k * 0.17, 0.55, 0.445, 0.1, 0.86, 0.08, oak);
    box(bar, 0, 1.1, 0, 5.03, 0.15, 1.04, cream, 0.07);
    asset(bar, 4, -1.48, 1.18, 0, 1.16);
    asset(bar, 7, 1.48, 1.18, 0, 0.75);
    asset(bar, 8, 0.56, 1.18, 0, 0.6);
    for (let j = 0; j < 3; j++)
      cyl(bar, -0.6 + j * 0.28, 1.31, 0.1, 0.11, 0.26, [cream, rust, mint][j]);
    for (let i of [0, 3]) asset(floor, 9, spots[i].x, 0.1, spots[i].z, 0.77);
    // A bookshelf with a lamp and side table between the reading seats.
    const library = group(floor, -7.68, 0.1, rowZ(1));
    library.rotation.y = Math.PI / 2;
    asset(library, 3, 0, 0, 0, 1.96);
    for (let k = 0; k < 3; k++) asset(library, 5, 0, 0.1 + k * 0.53, 0.2, 0.33);
    const table = group(floor, -4.8, 0.1, rowZ(1));
    cyl(table, 0, 0.42, 0, 0.26, 0.84, ink);
    cyl(table, 0, 0.86, 0, 0.43, 0.12, oak);
    asset(table, 6, 0, 0.92, 0, 0.81);
    // Two original arcade cabinets with illuminated pixel constellations.
    for (let i = 0; i < 2; i++) {
      const cab = group(floor, spots[2 + 3 * i].x, 0.1, rowZ(2) - 0.96),
        accent = i ? "#f3963f" : "#65d5ca";
      box(cab, 0, 0.68, 0, 1.53, 1.34, 0.85, ink, 0.06);
      box(cab, 0, 0.61, 0.44, 1.22, 0.84, 0.04, accent);
      box(cab, 0, 1.85, 0, 1.59, 1.36, 0.78, ink, 0.09);
      box(cab, 0, 1.85, 0.409, 1.29, 0.9, 0.05, "!#182045");
      for (let k = 0; k < 10; k++)
        box(
          cab,
          Math.sin(k * 7.4 + i) * 0.51,
          1.86 + Math.cos(k * 4) * 0.3,
          0.45,
          0.095,
          0.09,
          0.02,
          k % 3 ? "!" + accent : "!#ffec87",
        );
      box(cab, 0, 2.49, 0.08, 1.75, 0.29, 1, "!" + accent, 0.06);
      box(cab, 0, 1.19, 0.45, 1.72, 0.15, 0.59, oak, 0.05);
      ball(cab, -0.38, 1.36, 0.54, 0.105, rust);
      cyl(cab, 0.36, 1.28, 0.58, 0.11, 0.08, mint);
    }
    const media = group(floor, -7.65, 0.1, rowZ(2) - 0.22);
    media.rotation.y = 0.8;
    box(media, 0, 0.34, 0, 1.04, 0.68, 0.85, oak, 0.05);
    asset(media, 10, 0, 0.68, 0, 0.84);
    asset(floor, 11, -7.68, 0.1, rowZ(2) + 0.64, 0.62);
  }
  function architecture(rows) {
    depth = 11.6 + Math.max(0, rows - 2) * 3.95;
    span = 17;
    const z = -depth / 2,
      x = -8.5;
    box(floor, 0, -0.36, 0, 16.96, 0.61, depth, ink, 0.18);
    box(floor, 0, -0.11, 0, 17.04, 0.23, depth + 0.05, oak, 0.075);
    const boards = Math.round(depth / 0.46);
    for (let i = 0; i < boards; i++)
      box(
        floor,
        0,
        0.005,
        z + (depth / boards) * (i + 0.5),
        16.96,
        0.06,
        depth / boards - 0.014,
        ["#ebc995", "#efd1a6", "#f0cda0", "#eac494"][i % 4],
        0.015,
      );
    box(floor, 0, 1.85, z, 17, 0.24 + 3.5, 0.22, cream, 0.06);
    box(floor, x, 1.85, 0, 0.23, 3.74, depth, "#74aaa1", 0.06);
    box(floor, 0, 3.75, z, 17.15, 0.14, 0.34, oak, 0.04);
    box(floor, x, 3.75, 0, 0.34, 0.14, depth + 0.1, oak, 0.04);
    box(floor, 0, 0.17, z + 0.12, 16.9, 0.25, 0.09, "#ad7549");
    box(floor, x + 0.12, 0.17, 0, 0.09, 0.25, depth, "#477f77");
    for (const px of [-5.45, 5.45]) {
      box(floor, px, 2.22, z + 0.12, 4.83, 2.32, 0.14, ink, 0.025);
      panes.push(
        print(
          floor,
          px,
          2.22,
          z + 0.201,
          4.62,
          2.12,
          windows[+night + 2 * panes.length],
        ),
      );
      for (let k = -1; k <= 1; k += 2)
        box(floor, px + k * 0.77, 2.22, z + 0.23, 0.068, 2.19, 0.09, ink);
      box(floor, px, 2.7, z + 0.23, 4.65, 0.07, 0.09, ink);
      box(floor, px, 1.04, z + 0.25, 5.04, 0.12, 0.43, cream, 0.03);
    }
    for (let i = -13; i <= 13; i++)
      box(floor, i * 0.18, 1.9, z + 0.14, 0.109, 3.6, 0.13, oak);
    box(floor, 0, 2.46, z + 0.28, 3.08, 1.6, 0.1, cream, 0.05);
    print(floor, 0, 2.46, z + 0.34, 2.94, 1.47, sign);
    ao(floor, 0, 0.04, z + 1, 4.5, 2.2);
    asset(floor, 2, 0, 0.05, z + 0.99, 3.05);
    asset(floor, 0, 1.98, 0.04, z + 0.86, 1.69);
    asset(floor, 0, -2.05, 0.04, z + 0.87, 1.32);
    warm.position.set(-4, 3.9, 0);
    recreation();
    for (let side of [-1, 1]) {
      let px = side * 7.77;
      asset(floor, 0, px, 0.04, depth / 2 - 0.75, side === 1 ? 1.95 : 1.46);
      ao(floor, px, 0.045, depth / 2 - 0.75, 1.7, 1.4);
    }
    for (let i = 0; i < 2; i++) {
      let g = group(floor, (i ? 1 : -1) * 5.45, 0, z + 0.8);
      box(g, 0, 0.55, 0, 2.54, 1, 0.78, oak, 0.065);
      for (let j = -1; j <= 1; j++) {
        box(g, j * 0.81, 0.55, 0.402, 0.77, 0.8, 0.05, cream, 0.02);
        box(g, j * 0.81, 0.76, 0.46, 0.22, 0.05, 0.08, ink);
      }
      asset(g, 1, i ? 0.75 : -0.75, 1.06, 0, 0.59);
      box(g, 0, 1.16, 0, 0.5, 0.16, 0.4, ink);
      box(g, 0.06, 1.29, 0, 0.48, 0.09, 0.38, rust);
    }
  }
  function station(row, index, x, z, goal) {
    const g = group(floor, x, 0.04, z),
      color = row?.color || mint;
    const resting = goal?.area !== "Workspace";
    let screen, rug;
    g.userData.id = row?.id;
    if (resting && (goal.area !== areas[1] || !goal.seated)) {
      rug = cyl(g, 0, 0.068, 0, 0.57, 0.014, "#f7c986");
    } else if (resting) {
      g.position.y = 0.11;
      g.rotation.y = x < -4.5 ? 0.38 : -0.18;
      ao(g, 0, 0.015, 0, 2.72, 2.5);
      cyl(g, 0, 0.19, 0, 0.61, 0.32, ink);
      rug = box(g, 0, 0.43, 0, 2.02, 0.5, 1.68, "#d56c42", 0.21);
      box(g, 0, 0.72, -0.03, 1.64, 0.23, 1.38, "#ffcf8e", 0.105);
      box(g, 0, 1.03, -0.7, 1.96, 1.25, 0.43, "#cb6443", 0.205);
      for (let side of [-1, 1])
        box(g, side * 0.91, 0.78, 0, 0.36, 0.75, 1.57, "#e98b57", 0.155);
    } else {
      rug = box(g, 0, 0.02, 0, 2.95, 0.04, 2.54, "#c4b295", 0.02);
      ao(g, 0, 0.05, 0, 3.5, 3.05);
      for (let i of [-1, 1]) {
        box(g, i * 1.03, 0.48, 0.32, 0.13, 0.86, 0.91, ink, 0.04);
        box(g, i * 1.03, 0.09, 0.32, 0.22, 0.08, 1.08, ink, 0.04);
      }
      box(g, 0.74, 0.54, 0.33, 0.48, 0.66, 0.8, cream, 0.04);
      for (let j = 0; j < 3; j++)
        box(g, 0.74, 0.35 + 0.2 * j, 0.742, 0.21, 0.036, 0.03, oak);
      box(g, 0, 0.91, 0.35, 2.56, 0.15, 1.15, oak, 0.055);
      box(g, 0, 0.99, 0.35, 2.54, 0.045, 1.13, "#ffdc9f", 0.02);
      box(g, -0.12, 1.033, 0.16, 1.39, 0.034, 0.56, "#427374", 0.017);
      box(g, -0.18, 1.071, 0.1, 0.79, 0.05, 0.27, cream, 0.02);
      for (let j = 0; j < 3; j++)
        box(g, -0.18, 1.1, 0.03 + j * 0.067, 0.67, 0.015, 0.025, "#9ba9ad");
      const monitor = group(g, 0.32, 1.03, 0.65);
      monitor.rotation.y = 0.26;
      box(monitor, 0, 0.023, 0, 0.48, 0.044, 0.29, ink, 0.018);
      box(monitor, 0, 0.21, 0, 0.105, 0.42, 0.082, ink);
      box(monitor, 0, 0.57, 0, 1.1, 0.71, 0.123, ink, 0.052);
      screen = print(monitor, 0, 0.57, 0.066, 1.01, 0.6, screens[0]);
      const deco = [1, 5, 8, 6, 11, 7][Number(goal.id.slice(4))];
      asset(g, deco, -0.95, 1.02, 0.48, deco === 6 ? 0.65 : 0.39);
      cyl(g, 0.93, 1.16, 0.28, 0.117, 0.286, color);
      cyl(g, 0.93, 1.307, 0.28, 0.093, 0.012, "#704130");
      cyl(g, 0.93, 1.314, 0.28, 0.063, 0.01, "#ba8554");
      cyl(g, 0, 0.38, -0.53, 0.12, 0.64, ink);
      box(g, 0, 0.71, -0.57, 0.98, 0.18, 0.9, ink, 0.085);
      box(g, 0, 1.12, -0.92, 0.97, 0.93, 0.2, ink, 0.09);
    }
    if (!row || !row.id) return;
    const bot = group(floor, goal.x, goal.y, goal.z);
    bot.userData.id = row.id;
    bot.rotation.y = goal.yaw;
    const feet = [];
    for (let side of [-1, 1]) {
      const leg = group(bot, side * 0.214, 0.08, 0);
      box(leg, 0, -0.26, 0, 0.21, 0.51, 0.225, ink, 0.085);
      box(leg, 0, -0.535, 0.08, 0.325, 0.22, 0.45, cream, 0.085);
      box(leg, 0, -0.64, 0.08, 0.31, 0.055, 0.42, color, 0.02);
      feet.push(leg);
    }
    const prop = group(bot, 0, 0, 0);
    if (goal.area === areas[0]) {
      cyl(prop, 0.44, 0.49, 0.55, 0.14, 0.27, cream);
      cyl(prop, 0.44, 0.63, 0.55, 0.11, 0.015, "#744224");
    }
    if (goal.area === areas[1]) {
      for (let side of [-1, 1]) {
        const page = group(prop, side * 0.19, 0.43, 0.57);
        page.rotation.z = side * 0.31;
        page.rotation.x = 0.34;
        box(page, 0, 0, 0, 0.4, 0.06, 0.44, rust);
        box(page, 0, 0.049, 0, 0.39, 0.04, 0.43, cream);
      }
    }
    if (goal.area === areas[2]) {
      box(prop, 0, 0.37, 0.6, 0.8, 0.17, 0.23, ink, 0.075);
      for (let i of [-1, 1])
        ball(prop, i * 0.23, 0.47, 0.61, 0.058, i === 1 ? mint : rust);
    }
    const contact = ao(floor, goal.x, 0.119, goal.z, 1.24, 0.9);
    contact.visible = false;
    box(bot, 0, 0.365, 0, 0.77, 0.74, 0.62, color, 0.2);
    box(bot, 0, 0.36, 0.316, 0.26, 0.114, 0.025, cream, 0.01);
    const head = group(bot, 0, 1.04, 0);
    box(head, 0, 0, 0, 1.14, 0.9, 0.87, cream, 0.207);
    box(head, 0, -0.01, 0.276, 1.06, 0.68, 0.39, ink, 0.18);
    if (row.source === "cloud") {
      box(head, 0, 0.42, 0, 1.22, 0.12, 0.88, color, 0.055);
      box(head, 0, 0.4, 0.43, 0.97, 0.08, 0.4, color, 0.04);
    }
    if (row.source === "codex") {
      for (const sign of [-1, 1])
        box(
          head,
          sign * 0.51,
          0.44,
          0.02,
          0.19,
          0.39,
          0.24,
          color,
          0.07,
        ).rotation.z = -sign * 0.27;
    }
    const eyes = [],
      arms = [];
    for (let i of [-1, 1]) {
      const ear = cyl(head, i * 0.573, 0, 0.015, 0.215, 0.14, color);
      ear.rotation.z = Math.PI / 2;
      const eye = box(
        head,
        i * 0.196,
        0.014,
        0.477,
        0.095,
        0.207,
        0.04,
        "!#94ffe8",
        0.02,
      );
      eyes.push(eye);
      const arm = group(bot, i * 0.43, 0.51, 0.03);
      box(arm, 0, -0.169, 0.179, 0.195, 0.22, 0.55, cream, 0.093);
      ball(arm, 0, -0.184, 0.49, 0.145, color);
      arms.push(arm);
    }
    cyl(head, 0, 0.538, 0, 0.029, 0.25, ink);
    const bulb = ball(head, 0, 0.693, 0, 0.104, color);
    const badge = document.createElement("button");
    badge.className = "desk";
    badge.dataset.id = row.id;
    badge.dataset.zone = resting ? "lounge" : "work";
    badge.append(document.createElement("i"), document.createElement("b"));
    badge.firstChild.className = "dot";
    badge.onclick = () => pick(row.id);
    badges.append(badge);
    const point = new T.Vector3(
      x,
      resting ? 3.02 : 2.88,
      z - (resting ? 0 : 0.45),
    );
    return {
      feet,
      prop,
      contact,
      goal,
      g,
      bot,
      head,
      eyes,
      arms,
      bulb,
      badge,
      screen,
      rug,
      point,
      index,
      row,
    };
  }
  let dirty = true,
    width = 1,
    height = 1,
    unitsHigh = 1;
  function resize() {
    width = container.clientWidth;
    height = container.clientHeight;
    if (!width || !height) return;
    ren.setSize(width, height);
    const aspect = width / height;
    unitsHigh =
      Math.max(
        (depth * 0.86 + span * 0.52) * 0.58 + 3.45,
        (span * 0.925 + depth * 0.38 + 1.05) / aspect,
      ) * Math.max(1, height / Math.max(200, height - 95));
    cam.top = unitsHigh / 2;
    cam.bottom = -cam.top;
    cam.right = cam.top * aspect;
    cam.left = -cam.right;
    cam.updateProjectionMatrix();
    dirty = true;
  }
  new ResizeObserver(resize).observe(container);
  function move(action) {
    if (action === "reset") {
      cam.position.set(8.2, 15.3, 20.2);
      controls.target.set(0, 1.12, 0);
      cam.zoom = 1;
    } else if (action === "plus" || action === "minus")
      cam.zoom = T.MathUtils.clamp(
        cam.zoom * (action === "plus" ? 1.19 : 1 / 1.19),
        0.58,
        3.6,
      );
    else
      cam.position
        .sub(controls.target)
        .applyAxisAngle(
          new T.Vector3(0, 1, 0),
          action === "left" ? -0.28 : 0.28,
        )
        .add(controls.target);
    cam.updateProjectionMatrix();
    controls.update();
    dirty = true;
  }
  controls.addEventListener("change", () => (dirty = true));
  move("reset");
  resize();
  function select(id) {
    selected = id;
    for (let u of units)
      u.rug.material = mat(
        id === u.row.id
          ? "#fb9f4c"
          : u.row.state === "working"
            ? "#87b8a7"
            : u.row.state === "idle"
              ? "#d56c42"
              : "#cbb999",
      );
    dirty = true;
  }
  let nextTrip = 0,
    turn = 0;
  function place(u) {
    const walking = !!u.walk;
    u.badge.dataset.motion = walking ? "walking" : "resting";
    u.badge.dataset.area = u.goal.area;
    const label = walking
      ? "Walking to " + u.goal.area.toLowerCase()
      : u.goal.area;
    u.badge.title =
      u.row.name +
      " · " +
      (u.row.state === "idle" ? label : u.row.task || u.row.state);
    u.badge.setAttribute("aria-label", u.badge.title);
    if (u.row.state === "idle") updatePlace(u.row.id, label);
  }
  function sync(rows, id, change = null) {
    const next = JSON.stringify(
      rows.map((r) => [r.id, r.state === "idle", r.color]),
    );
    if (next !== key || change) {
      key = next;
      const before = new Map(units.map((u) => [u.row.id, u]));
      // The shell and imported furniture live for the viewer's lifetime.
      // Per-roster meshes share cached geometry/materials with the next group.
      if (!floor) {
        floor = group(scene);
        architecture(3);
        floor = group(scene);
      } else floor.clear();
      badges.replaceChildren();
      const goals = new Map(),
        taken = new Set();
      function reserve(row, goal) {
        goals.set(row.id, goal);
        taken.add(goal.id);
      }
      for (const r of rows) {
        const old = before.get(r.id);
        if (change?.id === r.id) reserve(r, change.to);
        else if (
          old &&
          (old.goal.area !== "Workspace") === (r.state === "idle")
        )
          reserve(r, old.goal);
      }
      const desks = Array.from({ length: 6 }, (_, i) => desk(i));
      for (const r of rows)
        if (!goals.has(r.id))
          reserve(
            r,
            (r.state === "idle" ? spots : desks).find(
              (pos) => !taken.has(pos.id),
            ),
          );
      function furnish(r, i, to) {
        const work = to.area === "Workspace";
        return station(
          r,
          i,
          to.x + (work ? 0.23 : 0),
          to.z + (work ? 0.54 : 0),
          to,
        );
      }
      units = rows.map((r, i) => {
        const goal = goals.get(r.id),
          u = furnish(r, i, goal),
          old = before.get(r.id);
        if (
          old &&
          !reduce.matches &&
          r.state !== "offline" &&
          old.row.state !== "offline"
        ) {
          if (old.goal.id === goal.id) u.walk = old.walk;
          else
            u.walk = old.walk
              ? redirect(old.walk, goal)
              : route(old.goal, goal);
        }
        return u;
      });
      for (const d of desks.slice(
        0,
        rows.filter((r) => r.state !== "idle").length > 4 ? 6 : 4,
      ))
        if (!taken.has(d.id)) furnish(null, 0, d);
      for (const s of spots.filter(
        (pos) => pos.area === areas[1] && pos.seated,
      ))
        if (!taken.has(s.id)) furnish(null, 0, s);
      resize();
      if (!nextTrip) nextTrip = performance.now() + 4600;
    }
    units.forEach((u, i) => {
      const r = (u.row = rows[i]);
      if (u.screen) u.screen.material = screens[+(r.state === "working")];
      u.bulb.material = mat(r.state === "working" ? "!#47ffb5" : r.color);
      u.bot.visible = r.state !== "offline";
      u.badge.className = "desk " + r.state + (r.id === id ? " selected" : "");
      u.badge.lastChild.textContent = r.name;
      place(u);
    });
    select(id);
  }
  function wander(id) {
    const idle = units.filter((u) => u.row.state === "idle" && !u.walk);
    const u = id ? idle.find((u) => u.row.id === id) : idle[turn % idle.length];
    if (!u) return;
    const to = nextStop(u.goal, new Set(units.map((v) => v.goal.id)), turn++);
    if (to)
      sync(
        units.map((v) => v.row),
        selected,
        { id: u.row.id, to },
      );
    nextTrip = performance.now() + 11000 + Math.random() * 5000;
  }
  const ray = new T.Raycaster(),
    v = new T.Vector3();
  let down;
  canvas.addEventListener(
    "pointerdown",
    (e) => (down = [e.clientX, e.clientY]),
  );
  canvas.addEventListener("pointerup", (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5)
      return;
    let b = canvas.getBoundingClientRect();
    ray.setFromCamera(
      {
        x: ((e.clientX - b.left) / width) * 2 - 1,
        y: 1 - (2 * (e.clientY - b.top)) / height,
      },
      cam,
    );
    let obj = ray.intersectObjects(
      units.flatMap((u) => [u.g, u.bot]),
      true,
    )[0]?.object;
    while (obj && !obj.userData.id) obj = obj.parent;
    pick(obj?.userData.id || null);
  });
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let prev = 0;
  function draw(ms) {
    requestAnimationFrame(draw);
    if (document.hidden) return;
    controls.update();
    if (
      !dirty &&
      (reduce.matches ||
        ms - prev < (units.some((u) => u.row.state === "working") ? 49 : 110))
    )
      return;
    const dt = prev ? Math.min(0.12, (ms - prev) / 1000) : 0;
    prev = ms;
    if (
      !reduce.matches &&
      ms >= nextTrip &&
      units.some((u) => u.row.state === "idle") &&
      !units.some((u) => u.walk)
    )
      wander();
    const t = reduce.matches ? 0 : ms * 0.001;
    for (const u of units) {
      const k = t + u.index * 2.8,
        busy = u.row.state === "working";
      if (u.walk) {
        const w = advance(u.walk, dt);
        if (!w.path.length || reduce.matches) {
          u.walk = null;
          place(u);
        }
        dirty = true;
      }
      const w = u.walk || u.goal,
        step = u.walk ? Math.sin(w.stride) : 0;
      u.bot.position.set(w.x, w.y, w.z);
      u.bot.rotation.y = w.yaw;
      u.contact.visible = !!u.walk;
      u.contact.position.set(w.x, 0.119, w.z);
      u.prop.visible = !u.walk;
      u.feet.forEach((leg, j) => {
        const phase = step * (j ? 1 : -1);
        leg.rotation.x = u.walk ? phase * 0.69 : u.goal.seated ? -1.18 : 0;
        leg.position.y = 0.08 + Math.max(0, phase) * 0.08;
      });
      u.head.position.y = 1.04 + Math.sin(k * (busy ? 5 : 1.8)) * 0.03;
      u.head.rotation.y = u.row.id === selected ? 0.28 : 0.15 * Math.sin(k);
      u.head.rotation.x =
        !u.walk && busy
          ? 0.105 + 0.06 * Math.sin(k * 6)
          : !u.walk && u.goal.area === areas[1]
            ? 0.24
            : 0;
      u.eyes.forEach((m) => (m.scale.y = k % 5.1 < 0.15 ? 0.12 : 1));
      u.arms.forEach(
        (a, j) =>
          (a.rotation.x = u.walk
            ? 0.91 + step * (j ? -0.61 : 0.61)
            : busy
              ? 0.12 + Math.sin(k * 13 + j * 3) * 0.24
              : u.goal.area === areas[2]
                ? 0.18 + 0.12 * Math.sin(k * 7 + j)
                : 0.19),
      );
    }
    if (units.some((u) => u.walk)) {
      const offsets = passingOffsets(units.map((u) => u.walk));
      units.forEach((u, i) => {
        if (!u.walk) return;
        const delta = offsets[i];
        u.bot.position.x += delta.x;
        u.bot.position.z += delta.z;
        u.contact.position.x = u.bot.position.x;
        u.contact.position.z = u.bot.position.z;
      });
    }
    // Reuse the shadow atlas between layout/status changes.
    ren.shadowMap.autoUpdate = false;
    if (dirty) ren.shadowMap.needsUpdate = true;
    ren.render(scene, cam);
    if (dirty) {
      const used = [];
      for (const u of units) {
        v.copy(u.bot.position);
        v.y += 2.04;
        v.project(cam);
        const b = u.badge,
          w = b.offsetWidth,
          h = b.offsetHeight;
        let x = ((1 + v.x) * width) / 2 - w / 2,
          y = ((1 - v.y) * height) / 2 - h - 3;
        b.style.visibility =
          Math.abs(v.x) > 1 || Math.abs(v.y) > 1 ? "hidden" : "visible";
        x = Math.max(3, Math.min(width - w - 3, x));
        for (
          let j = 0;
          j < 5 &&
          used.some(
            (a) =>
              Math.abs(a.y - y) < h + 2 && a.x < x + w + 2 && a.x + a.w + 2 > x,
          );
          j++
        )
          y -= h + 3;
        used.push({ x, y, w });
        b.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
      }
      dirty = false;
    }
  }
  requestAnimationFrame(draw);
  return { light, select, sync, move, wander };
}

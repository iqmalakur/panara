import {
  DirectionalLight, Group, HemisphereLight, OrthographicCamera,
  Scene, Vector3, WebGLRenderer,
} from "three";
import type { TargetConfig } from "@/types/target";
import type { ArrowEntry } from "@/types/target-session";
import { createArrowModel, disposeArrowModel } from "@/lib/arrow-model";
import type { ArrowStyle } from "@/lib/arrow-style";
import { createScoringArrow, poseScoringArrow, scoringArrowRotation } from "../scoring/target-arrow-pose";
import { createArrowShadows } from "../scoring/arrow-shadows";

export class HistoryArrowScene {
  private renderer: WebGLRenderer;
  private shadows: ReturnType<typeof createArrowShadows>;
  private scene = new Scene();
  private camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 4800);
  private template: Group;
  private groups: Group[];
  private boards: HTMLElement[];
  private observer: ResizeObserver;
  private maxCanvasSize: number;
  private frame = 0;
  private width = 0;
  private height = 0;
  private top = 0;
  private layoutDirty = true;
  private lost = false;

  constructor(
    private root: HTMLElement,
    private target: TargetConfig,
    private ends: ArrowEntry[][],
    private style: ArrowStyle,
    private availability: (ready: boolean) => void,
  ) {
    this.renderer = new WebGLRenderer({ alpha: true, antialias: true });
    this.template = createArrowModel(style);
    this.renderer.setClearColor("#000000", 0);
    const gl = this.renderer.getContext();
    const viewportLimits = gl.getParameter(gl.MAX_VIEWPORT_DIMS) as Int32Array;
    this.maxCanvasSize = Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), ...viewportLimits);
    this.renderer.autoClear = false;
    const canvas = this.renderer.domElement;
    canvas.className = "absolute left-0 z-10 pointer-events-none";
    canvas.setAttribute("aria-hidden", "true");
    this.root.append(canvas);
    this.camera.position.z = 2400;
    this.scene.add(new HemisphereLight("#fff1d1", "#65776d", 3));
    const key = new DirectionalLight("#fff3da", 4);
    this.shadows = createArrowShadows(this.renderer, this.scene, key);
    this.scene.add(key, this.shadows.surface);
    this.boards = Array.from(root.querySelectorAll<HTMLElement>("[data-history-end]"));
    this.groups = this.createGroups();

    const layout = root.parentElement;
    this.observer = new ResizeObserver((entries) => {
      // When the whole section moves, the canvas only needs to check its viewport coverage.
      if (entries.some(({ target }) => target !== layout)) this.layoutDirty = true;
      this.schedule();
    });
    this.observer.observe(root);
    if (layout) this.observer.observe(layout);
    for (const board of this.boards) this.observer.observe(board);

    window.addEventListener("scroll", this.schedule, { passive: true });
    window.addEventListener("resize", this.invalidateLayout);
    canvas.addEventListener("webglcontextlost", this.contextLost);
    canvas.addEventListener("webglcontextrestored", this.contextRestored);
    this.render();
    this.availability(true);
  }

  setStyle(style: ArrowStyle) {
    if (style === this.style) return;

    const previous = this.template;
    this.template = createArrowModel(style);
    this.style = style;
    this.scene.remove(...this.groups);
    this.groups = this.createGroups();
    disposeArrowModel(previous);
    this.invalidateLayout();
  }

  private createGroups() {
    return this.ends.map((entries) => {
      const group = new Group();
      for (const entry of entries) {
        if (entry.status === "hit" || entry.status === "miss") group.add(createScoringArrow(this.template));
      }
      group.visible = false;
      this.scene.add(group);
      return group;
    });
  }

  private schedule = () => {
    if (!this.frame) this.frame = requestAnimationFrame(this.render);
  };

  private invalidateLayout = () => {
    this.layoutDirty = true;
    this.schedule();
  };

  private render = () => {
    this.frame = 0;
    if (this.lost) return;

    const sectionHeight = this.root.clientHeight;
    const viewportTop = -this.root.getBoundingClientRect().top;
    const viewportHeight = window.innerHeight;
    const buffer = Math.ceil(viewportHeight / 3);
    const width = this.root.clientWidth;
    const height = Math.min(sectionHeight, viewportHeight + 2 * buffer);
    if (width === 0 || height === 0) return;

    // The canvas moves with the boards. Refill it before scrolling reaches an edge of the rendered area.
    const top = Math.min(sectionHeight - height, Math.max(0, Math.floor(viewportTop) - buffer));
    const coversViewport = this.top <= Math.max(0, viewportTop)
      && this.top + this.height >= Math.min(sectionHeight, viewportTop + viewportHeight);
    const pixelRatio = Math.min(window.devicePixelRatio, 2, this.maxCanvasSize / Math.max(width, height));
    const resized = width !== this.width || height !== this.height || pixelRatio !== this.renderer.getPixelRatio();
    if (!this.layoutDirty && !resized && coversViewport && Math.abs(top - this.top) < buffer / 2) return;

    this.layoutDirty = false;
    this.top = top;
    this.renderer.domElement.style.top = `${top}px`;
    if (resized) this.resize(width, height, pixelRatio);

    this.renderer.setScissorTest(false);
    this.renderer.clear();
    const origin = this.renderer.domElement.getBoundingClientRect();
    this.boards.forEach((element, index) => this.drawBoard(element, index, origin));
  };

  private resize(width: number, height: number, pixelRatio: number) {
    this.width = width;
    this.height = height;
    this.renderer.setDrawingBufferSize(width, height, pixelRatio);
    this.renderer.domElement.style.width = `${width}px`;
    this.renderer.domElement.style.height = `${height}px`;
    this.camera.left = -width / 2;
    this.camera.right = width / 2;
    this.camera.top = height / 2;
    this.camera.bottom = -height / 2;
    this.camera.updateProjectionMatrix();
  }

  private drawBoard(element: HTMLElement, index: number, origin: DOMRect) {
    const rect = element.getBoundingClientRect();
    const boardLeft = rect.left - origin.left;
    const boardTop = rect.top - origin.top;
    const left = Math.max(0, boardLeft);
    const right = Math.min(this.width, boardLeft + rect.width);
    const top = Math.max(0, boardTop);
    const bottom = Math.min(this.height, boardTop + rect.height);
    if (right <= left || bottom <= top) return;

    const group = this.groups[index];
    const center = new Vector3(boardLeft + rect.width / 2 - this.width / 2,
      this.height / 2 - boardTop - rect.height / 2, 0);
    const size = Math.min(170, rect.width * 0.476) * 3 * 0.9;
    let arrowIndex = 0;
    for (const entry of this.ends[index]) {
      if (entry.status !== "hit" && entry.status !== "miss") continue;
      const arrow = group.children[arrowIndex++] as Group;
      arrow.position.set(
        center.x + entry.x / this.target.box.halfWidth * rect.width / 2,
        center.y - entry.y / this.target.box.halfHeight * rect.height / 2, 0,
      );
      // Looking from the target center makes each shaft lean outward from its impact.
      poseScoringArrow(arrow, size, true, scoringArrowRotation(arrow.position, center));
    }
    group.visible = true;
    this.shadows.update(center, rect.width, rect.height);
    this.renderer.setScissorTest(true);
    this.renderer.setScissor(left, this.height - bottom, right - left, bottom - top);
    this.renderer.render(this.scene, this.camera);
    group.visible = false;
  }

  private contextLost = (event: Event) => {
    event.preventDefault();
    this.lost = true;
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.availability(false);
  };

  private contextRestored = () => {
    this.lost = false;
    this.layoutDirty = true;
    cancelAnimationFrame(this.frame);
    this.render();
    this.availability(true);
  };

  dispose() {
    cancelAnimationFrame(this.frame);
    this.observer.disconnect();
    window.removeEventListener("scroll", this.schedule);
    window.removeEventListener("resize", this.invalidateLayout);
    this.renderer.domElement.removeEventListener("webglcontextlost", this.contextLost);
    this.renderer.domElement.removeEventListener("webglcontextrestored", this.contextRestored);
    disposeArrowModel(this.template);
    this.shadows.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.availability(false);
  }
}

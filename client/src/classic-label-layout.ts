import { Vector3, type PerspectiveCamera, type Sprite } from "three";

// Resolve billboard rectangles in camera space after orbit and suit animation.
// Reserve the interaction first, then planet vitals, then other nearby labels.
export class ClassicLabelLayout {
  private center = new Vector3();
  private scale = new Vector3();
  private boxes: number[] = [];
  begin(camera: PerspectiveCamera) {
    camera.updateMatrixWorld();
    this.boxes.length = 0;
  }
  place(camera: PerspectiveCamera, label: Sprite) {
    if (!label.visible) return;
    const c = label.getWorldPosition(this.center).applyMatrix4(camera.matrixWorldInverse);
    if (-c.z < camera.near || -c.z > camera.far) { label.visible = false; return; }
    const z = -c.z;
    label.getWorldScale(this.scale);
    c.applyMatrix4(camera.projectionMatrix);
    const w = this.scale.x * camera.projectionMatrix.elements[0] / (2*z);
    const h = this.scale.y * camera.projectionMatrix.elements[5] / (2*z);
    const boxes = this.boxes;
    if (Math.abs(c.x)+w>1 || Math.abs(c.y)+h>1) { label.visible=false; return; }
    for (let i=0;i<boxes.length;i+=4) {
      if (Math.abs(c.x-boxes[i]) < w+boxes[i+2]+.012 && Math.abs(c.y-boxes[i+1]) < h+boxes[i+3]+.018) {
        label.visible=false;
        return;
      }
    }
    boxes.push(c.x,c.y,w,h);
  }
}

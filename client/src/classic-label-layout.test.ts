import { expect, it } from "vitest";
import { PerspectiveCamera, Sprite } from "three";
import { ClassicLabelLayout } from "./classic-label-layout";

it("keeps the planet status legible and restores nearby interaction labels after orbit",()=>{
  const camera = new PerspectiveCamera(58, 1.6, .1, 160);
  const status = new Sprite(), cannon = new Sprite(), layout = new ClassicLabelLayout();
  status.position.set(0,0,-25);
  status.scale.set(7.2,2.1,1);
  cannon.position.set(0,0,-10);
  cannon.scale.set(3.5,.88,1);
  function frame(){
    status.visible = cannon.visible = true;
    layout.begin(camera);
    layout.place(camera,status);
    layout.place(camera,cannon);
  }
  frame();
  expect(status.visible).toBe(true);
  expect(cannon.visible).toBe(false);
  camera.position.x=7;
  camera.lookAt(status.position);
  frame();
  expect(status.visible).toBe(true);
  expect(cannon.visible).toBe(true);
  cannon.position.set(0,0,30);
  frame();
  expect(cannon.visible).toBe(false);
});

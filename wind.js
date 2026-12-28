/* one wind for everything: aircraft, trees, waves and clouds */
import {THREE} from './core.js';
export const wind={
  base:7,speed:7,dir:new THREE.Vector2(.92,.39),vel:new THREE.Vector3(),
  u:{wT:{value:0},wDir:{value:new THREE.Vector2(.92,.39)},wStr:{value:1}},
  update(t){
    const gust=1+.28*Math.sin(t*.37)+.18*Math.sin(t*1.13+2)+.1*Math.sin(t*2.9+.7);
    this.speed=this.base*gust;this.vel.set(this.dir.x*this.speed,0,this.dir.y*this.speed);
    this.u.wT.value=t;this.u.wStr.value=this.speed/8}
};

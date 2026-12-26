// Shop metres, seconds. The same launch speeds and steering response as Dream.
export class Motion {
  constructor(){this.reset();}
  reset(){
    this.z=this.feet=this.v=this.dx=this.dy=this.land=this.power=this.age=0;
    this.air=this.run=this.queue=false;
  }
  jump(){if(!this.air&&this.land<.12)this.queue=true;}
  velocity(x,y,fast,dt){
    if(this.queue){
      this.queue=false;
      this.air=true;this.land=this.age=0;
      this.run=fast&&Math.hypot(x,y)>.1;
      this.v=this.run?3.50:3.35;
      this.dx=x;this.dy=y;
    }
    const pace=Math.hypot(this.dx,this.dy),wish=Math.hypot(x,y);
    if(this.air){
      if(wish&&pace){
        const t=1-Math.exp(-.9*dt);
        this.dx+=(x*pace/wish-this.dx)*t;
        this.dy+=(y*pace/wish-this.dy)*t;
        const k=pace/Math.hypot(this.dx,this.dy);
        this.dx*=k;this.dy*=k;
      }
    }else{
      const t=this.run?this.land/.28:0;
      const brake=1-.18*Math.sin(Math.PI*t);
      this.dx=x*brake+(this.dx-x)*t*.58;
      this.dy=y*brake+(this.dy-y)*t*.58;
    }
    return [this.dx,this.dy];
  }
  advance(floor,dt){
    this.land=Math.max(0,this.land-dt);
    if(this.air||floor<this.z-.001){
      this.age+=dt;
      this.z+=(this.v-4.905*dt)*dt;
      this.v-=9.81*dt;
      if(this.z<=floor&&this.v<=0){
        this.z=floor;
        if(this.air||this.v< -1.65){
          this.power=this.air?(this.run?1:.63):.36;
          this.land=this.run?.28:.19;
        }
        this.v=0;this.air=false;
      }
    }else this.z=floor;
    // Blend the boot height on curbs. Never interpolate through a ballistic arc.
    this.feet+=Math.max(-3.8*dt,Math.min(3.8*dt,this.z-this.feet));
    if(Math.abs(this.z-this.feet)<.0001)this.feet=this.z;
  }
  pose(){
    if(this.air)return [0,1,Math.min(1,Math.max(0,(1.3-this.v)/4)),Math.min(1,this.age*10)];
    const t=this.land/(this.run?.28:.19);
    return [2,2,0,this.power*Math.min(1,t*1.45)*(1-.55*Math.max(0,(t-.72)/.28))];
  }
}

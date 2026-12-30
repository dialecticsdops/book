// The paper model: 28 bending leaves and a spine.
import * as THREE from 'three';
export const N=28, W=1, H=W*1287/910, SEG=36, T=.062, D=T/N;
const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), ss=x=>{x=cl(x);return x*x*(3-2*x)}, mix=(a,b,t)=>a+(b-a)*t;
// rest profile: angle of the sheet at arc length s for a given height change
function rest(dz,s){const L=.05+Math.abs(dz)*3.2,u=s/L;if(u>=1)return 0;return Math.atan(dz*6*u*(1-u)/L)}
export class Book{
  constructor(tex){ // tex(i) -> texture for page i (1..56)
    this.g=new THREE.Group(); this.leaves=[]; this.tex=tex;
    const edge=new THREE.MeshStandardMaterial({color:0xe9e6ee,roughness:.95}), blue=new THREE.MeshStandardMaterial({color:0x364987,roughness:.5});
    for(let i=0;i<N;i++){
      const cover=i==0||i==N-1, geo=[0,1].map(side=>{const g=new THREE.BufferGeometry(),n=(SEG+1)*2,uv=new Float32Array(n*2),ix=[];
        for(let a=0;a<=SEG;a++)for(let b=0;b<2;b++){const k=(a*2+b)*2;uv[k]=side?1-a/SEG:a/SEG;uv[k+1]=b}
        for(let a=0;a<SEG;a++){const k=a*2;side?ix.push(k,k+1,k+2,k+1,k+3,k+2):ix.push(k,k+2,k+1,k+1,k+2,k+3)}
        g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setIndex(ix);g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),3);return g});
      // rim: outer edge + top + bottom strips
      const rg=new THREE.BufferGeometry(),rx=[];rg.setAttribute('position',new THREE.BufferAttribute(new Float32Array((SEG+1)*4*3),3));
      for(let a=0;a<SEG;a++){const k=a*4;for(const[p,q]of[[0,2],[3,1]])rx.push(k+p,k+q,k+4+p,k+q,k+4+q,k+4+p)}
      const e=SEG*4;rx.push(e,e+2,e+1,e+1,e+2,e+3);rg.setIndex(rx);
      const m=[0,1].map(s=>new THREE.MeshStandardMaterial({color:0xffffff,roughness:cover?.78:.95}));
      const me=[0,1].map(s=>{const o=new THREE.Mesh(geo[s],m[s]);o.castShadow=o.receiveShadow=true;o.frustumCulled=false;o.userData.leaf=i;o.userData.side=s;this.g.add(o);return o});
      const r=new THREE.Mesh(rg,Object.assign((cover?blue:edge).clone(),{side:THREE.DoubleSide}));r.receiveShadow=true;r.frustumCulled=false;this.g.add(r);
      this.leaves.push({geo,rg,m,me,cover});
    }
    const sg=new THREE.PlaneGeometry(1,1,16,1);this.spine=new THREE.Mesh(sg,Object.assign(blue.clone(),{side:THREE.BackSide}));const ins=new THREE.Mesh(sg,Object.assign(edge.clone(),{side:THREE.FrontSide}));ins.frustumCulled=false;ins.receiveShadow=true;this.g.add(ins);this.spine.castShadow=true;this.spine.frustumCulled=false;this.g.add(this.spine);
  }
  load(i){const l=this.leaves[i];if(!l||l.loaded)return;l.loaded=1;for(const s of[0,1]){l.m[s].map=this.tex(2*i+1+s);l.m[s].needsUpdate=true}}
  // turn[i] in 0..1, how far leaf i has gone over
  pose(turn){
    let done=0;for(const t of turn)done+=t; const f=done/N; // spine roll
    const beta=Math.PI*ss(cl(done/2))*.5+Math.PI*.5*ss(cl((done-(N-2))/2)); this.f=f;
    const pts=[];
    for(let i=0;i<N;i++){
      const o=(i+.5)*D; // distance from front cover along spine
      // spine line: closed => vertical, front on top; open => flat, front at left
      const zr=(N-i-.5)*D, zl=(i+.5)*D, t=turn[i], l=this.leaves[i], lag=l.cover?.05:.26, bow=l.cover?.10:.55;
      const px=(o-T*f)*Math.sin(beta), low=mix(zr,zl,t)*.8, pz=beta<=Math.PI/2?mix(T-o,low,ss(beta/(Math.PI/2))):mix(low,o,ss(beta/(Math.PI/2)-1));
      let x=px,z=pz;const X=[],Z=[],A=[],ds=W/SEG;
      for(let a=0;a<=SEG;a++){const s=a*ds,u=s/W;
        const tt=cl(t+Math.sin(Math.PI*t)*lag*(.5-u)*.9), ar=rest(zr-pz,s), al=Math.PI-rest(zl-pz,s);
        const ang=mix(ar,al,tt)+Math.sin(Math.PI*t)*bow*Math.sin(Math.PI*u)*.35;
        A.push(ang);X.push(x);Z.push(z);x+=Math.cos(ang)*ds;z+=Math.sin(ang)*ds;}
      const h=D*(l.cover?.55:.46), hh=H/2+(l.cover?.004:0);
      const P=l.geo.map(g=>g.attributes.position.array),R=l.rg.attributes.position.array;
      for(let a=0;a<=SEG;a++){const nx=-Math.sin(A[a])*h,nz=Math.cos(A[a])*h,ex=l.cover&&a==SEG?.004:0;
        for(let b=0;b<2;b++){const y=b?hh:-hh,k=(a*2+b)*3,x0=X[a]+Math.cos(A[a])*ex,z0=Z[a];
          P[0][k]=x0+nx;P[0][k+1]=y;P[0][k+2]=z0+nz;P[1][k]=x0-nx;P[1][k+1]=y;P[1][k+2]=z0-nz;
          const r=(a*4+b)*3;R[r]=x0+nx;R[r+1]=y;R[r+2]=z0+nz;R[r+6]=x0-nx;R[r+7]=y;R[r+8]=z0-nz}}
      for(const g of[...l.geo,l.rg]){g.attributes.position.needsUpdate=true;g.computeVertexNormals()}
      if(i==0||i==N-1)pts.push([px,pz]);
    }
    const sp=this.spine.geometry.attributes.position,[a,b]=pts,dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz)||1;
    for(let k=0;k<=16;k++)for(let r=0;r<2;r++){const u=k/16,o=Math.sin(Math.PI*cl(u))*.004+.0015,i=r*17+k;sp.setXYZ(i,a[0]+dx*u+dz/L*o,(r?-1:1)*(H/2+.004),a[1]+dz*u-dx/L*o)}
    sp.needsUpdate=true;this.spine.geometry.computeVertexNormals();
  }
}

var W=Object.defineProperty;var A=(h,o,s)=>o in h?W(h,o,{enumerable:!0,configurable:!0,writable:!0,value:s}):h[o]=s;var c=(h,o,s)=>A(h,typeof o!="symbol"?o+"":o,s);import{K as C,W as M,g as B,A as N,D as U,M as V,r as b,k as S,l as T,t as k,j as y,U as P,X as L}from"./stage-CQj-vsyb.js";function G(h="#e62c3e",o="#fff6e6",s=6){const t=document.createElement("canvas");t.width=256,t.height=256;const e=t.getContext("2d"),r=256/2,m=256/2;e.fillStyle=o,e.fillRect(0,0,256,256);const a=e.getImageData(0,0,256,256),l=a.data,v=new b(h),f=new b(o);for(let p=0;p<256;p++)for(let u=0;u<256;u++){const d=(u-r)/r,g=(p-m)/m,n=Math.hypot(d,g),D=Math.atan2(g,d)+n*4.2,R=Math.sin(D*s),z=y.smoothstep(R,-.18,.18),x=(p*256+u)*4;l[x]=Math.round(y.lerp(f.r,v.r,z)*255),l[x+1]=Math.round(y.lerp(f.g,v.g,z)*255),l[x+2]=Math.round(y.lerp(f.b,v.b,z)*255),l[x+3]=255}e.putImageData(a,0,0);const w=new S(t);return w.colorSpace=T,w}function H(h="#9d6a39",o="#6f4520"){const i=document.createElement("canvas");i.width=256,i.height=256;const t=i.getContext("2d");t.fillStyle=h,t.fillRect(0,0,256,256),t.strokeStyle=o,t.globalAlpha=.28;for(let r=0;r<48;r++){const m=r/48*256;t.lineWidth=1+Math.random()*2.2,t.beginPath();for(let a=0;a<=256;a+=16){const l=m+Math.sin(a*.04+r)*3.5;a===0?t.moveTo(a,l):t.lineTo(a,l)}t.stroke()}const e=new S(i);return e.colorSpace=T,e.wrapS=e.wrapT=k,e}function j(){return new P({transparent:!0,depthWrite:!1,side:L,uniforms:{uTime:{value:0}},vertexShader:`
      uniform float uTime;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        float wobble = sin(position.y * 5.0 + uTime * 3.4) * 0.03 + cos(position.x * 4.5 - uTime * 2.7) * 0.025;
        vec3 displaced = position + normal * wobble;
        vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,fragmentShader:`
      uniform float uTime;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying vec2 vUv;
      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(vViewDir);
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 2.4);

        // Thin-film rainbow interference bands
        float phase = fresnel * 9.5 + uTime * 1.3 + vUv.y * 2.2;
        vec3 irid = 0.55 + 0.45 * cos(phase + vec3(0.0, 2.094, 4.188));

        // Dual studio specular highlights
        vec3 L1 = normalize(vec3(0.45, 0.78, 0.6));
        vec3 H1 = normalize(L1 + V);
        float spec1 = pow(clamp(dot(N, H1), 0.0, 1.0), 42.0);
        vec3 L2 = normalize(vec3(-0.6, -0.3, 0.5));
        float spec2 = pow(clamp(dot(N, normalize(L2 + V)), 0.0, 1.0), 18.0) * 0.35;

        vec3 col = mix(vec3(0.72, 0.92, 1.0), irid, 0.78) + vec3(1.0) * (spec1 * 1.15 + spec2);
        float alpha = clamp(0.14 + fresnel * 0.72 + spec1 * 0.65, 0.0, 0.92);
        gl_FragColor = vec4(col, alpha);
      }
    `})}class E{constructor(o,s=24){c(this,"mesh");c(this,"points",[]);c(this,"maxPoints");c(this,"positions");c(this,"colors");c(this,"geom");c(this,"mat");c(this,"maxAge",.22);c(this,"halfWidth",.16);c(this,"mode","silver");this.maxPoints=s,this.positions=new Float32Array(s*2*3),this.colors=new Float32Array(s*2*3);const i=[];for(let t=0;t<s-1;t++){const e=t*2,r=e+1,m=e+2,a=e+3;i.push(e,r,m,r,a,m)}this.geom=new C,this.geom.setAttribute("position",new M(this.positions,3)),this.geom.setAttribute("color",new M(this.colors,3)),this.geom.setIndex(i),this.mat=new B({vertexColors:!0,transparent:!0,opacity:.92,side:U,depthWrite:!1,blending:N}),this.mesh=new V(this.geom,this.mat),this.mesh.frustumCulled=!1,o.add(this.mesh)}setStyle(o){this.mode=o}push(o,s,i){this.points.unshift({x:o,y:s,z:i,age:0}),this.points.length>this.maxPoints&&this.points.pop()}clear(){this.points.length=0,this.geom.setDrawRange(0,0)}update(o){for(let t=this.points.length-1;t>=0;t--)this.points[t].age+=o,this.points[t].age>this.maxAge&&this.points.splice(t,1);const s=this.points.length;if(s<2){this.geom.setDrawRange(0,0);return}const i=new b;for(let t=0;t<s;t++){const e=this.points[t],r=this.points[Math.max(0,t-1)],m=this.points[Math.min(s-1,t+1)];let a=m.x-r.x,l=m.y-r.y;const v=Math.hypot(a,l)||1;a/=v,l/=v;const f=-l,w=a,p=Math.max(0,1-e.age/this.maxAge),u=Math.sin(t/(s-1)*Math.PI)*p,d=this.mode==="lightning"&&t>0&&t<s-1?Math.sin(t*19.3+e.age*90)*.14:0,g=this.halfWidth*(.2+u*.95),n=t*6;this.positions[n]=e.x+f*(g+d),this.positions[n+1]=e.y+w*(g+d),this.positions[n+2]=e.z,this.positions[n+3]=e.x-f*(g-d),this.positions[n+4]=e.y-w*(g-d),this.positions[n+5]=e.z,this.mode==="rainbow"?i.setHSL((t/s+e.age*2.5)%1,.95,.62):this.mode==="lightning"?i.setRGB(.45+.55*p,.85,1):this.mode==="sparkles"?i.setHSL(.11+t%2*.78,.95,.72):i.setRGB(1,.96,.85),i.multiplyScalar(p),this.colors[n]=i.r,this.colors[n+1]=i.g,this.colors[n+2]=i.b,this.colors[n+3]=i.r,this.colors[n+4]=i.g,this.colors[n+5]=i.b}this.geom.attributes.position.needsUpdate=!0,this.geom.attributes.color.needsUpdate=!0,this.geom.setDrawRange(0,(s-1)*6)}}export{E as R,G as a,j as b,H as m};

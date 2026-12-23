'use client';

import { useEffect, useRef } from 'react';

export function StudyObjects() {
  const surface = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = surface.current;
    if (!canvas || typeof IntersectionObserver === 'undefined' ||
        (navigator as Navigator & { connection?: {saveData?: boolean} }).connection?.saveData) return;
    const enabled = matchMedia('(min-width: 900px) and (prefers-reduced-motion: no-preference)');
    let visible = false, disposed = false, loading = false;
    let start: (() => void) | undefined, stop: (() => void) | undefined;
    let dispose: (() => void) | undefined;
    async function refresh() {
      if (disposed || !enabled.matches || !visible || document.hidden) return stop?.();
      if (start) return start();
      if (loading) return;
      loading = true;
      const module3D = await import('three').catch(() => null);
      if (!module3D || disposed || !canvas) return;
      const T = module3D;
      const context = canvas.getContext('webgl2', { alpha:true, antialias:true });
      if (!context) return;
      const renderer = new T.WebGLRenderer({canvas, context, alpha:true, antialias:true});
      renderer.setSize(540,420,false);
      const scene = new T.Scene();
      const camera = new T.OrthographicCamera(-3.6,3.6,2.8,-2.8,.1,30);
      camera.position.z = 10;
      const book = new T.Group(), pencil = new T.Group();
      scene.add(book, pencil, new T.HemisphereLight(0xfff9df,0xabbbe2,2));
      const light = new T.DirectionalLight(0xfff4d8,2.25);
      light.position.set(-3,6,5);
      scene.add(light);
      function part(parent: InstanceType<typeof T.Group>, color: number, x:number,y:number,z:number,
                    w:number,h:number,d:number) {
        const mesh = new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color}));
        mesh.position.set(x,y,z);
        parent.add(mesh);
        return mesh;
      }
      for (const side of [-1,1]) {
        const leaf = new T.Group();
        leaf.rotation.y = -side*.32;
        book.add(leaf);
        part(leaf,0x146452,side*.93,0,-.15,1.9,2.55,.13);
        part(leaf,0xfffae3,side*.91,0,0,1.78,2.42,.2);
        for(let i=0;i<6;i++) part(leaf,i===0?0x588e83:0xc9cecf,side*.86,.8-i*.29,.104,i===0?.83:1.3,.052,.01);
        if(side===1) part(leaf,0xf19c4e,1.35,-.91,.113,.18,1.08,.025);
      }
      part(pencil,0xf5b942,0,0,0,.21,2,.21);
      part(pencil,0x829298,0,1,0,.23,.2,.23);
      part(pencil,0xed8c82,0,1.18,0,.21,.19,.21);
      const tip = new T.Mesh(new T.ConeGeometry(.15,.46,8),new T.MeshStandardMaterial({color:0xf3cf96}));
      tip.rotation.x=Math.PI; tip.position.y=-1.23; pencil.add(tip);
      part(pencil,0x123c35,0,-1.43,0,.05,.11,.05);
      let px=0,py=0,frame=0,elapsed=0,last=0;
      const lean = (e:PointerEvent) => {px=e.clientX/innerWidth-.5; py=e.clientY/innerHeight-.5};
      const draw = (now:number) => {
        frame=requestAnimationFrame(draw);
        if (now-last<32) return;
        elapsed+=Math.min(now-last,60)/1000;
        last=now;
        book.position.set(-.48,Math.sin(elapsed*1.22)*.16,0);
        book.rotation.x+=(-.59+py*.44-book.rotation.x)*.14;
        book.rotation.y+=(.21+px*.72-book.rotation.y)*.14;
        book.rotation.z=-.24+Math.sin(elapsed*.8)*.065;
        pencil.position.set(2.05+Math.sin(elapsed)*.14,.48+Math.cos(elapsed*1.22)*.24,.85);
        pencil.rotation.set(.2,elapsed*.72,-.54+px*.26);
        renderer.render(scene,camera);
      };
      start=()=>{if(!frame){window.addEventListener('pointermove',lean);frame=requestAnimationFrame(draw)}};
      stop=()=>{window.removeEventListener('pointermove',lean);cancelAnimationFrame(frame);frame=0};
      dispose=()=>{
        scene.traverse(m=>{if(m instanceof T.Mesh){m.geometry.dispose();m.material.dispose()}});
        renderer.dispose();
      };
      void refresh();
    }
    const watch=new IntersectionObserver(([e])=>{visible=e.isIntersecting;void refresh()});
    watch.observe(canvas);
    enabled.addEventListener('change',refresh);
    document.addEventListener('visibilitychange',refresh);
    return ()=>{disposed=true;watch.disconnect();enabled.removeEventListener('change',refresh);
      document.removeEventListener('visibilitychange',refresh);stop?.();dispose?.()};
  },[]);
  return <canvas ref={surface} aria-hidden="true" />;
}

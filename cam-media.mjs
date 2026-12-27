// Container writers adapted from FM1 Studio. No project assets.
  // MP4 BEGIN
  // Minimal non-fragmented MP4 (H.264 + AAC) writer, so the default export never
  // needs a second FFmpeg pass after the last frame. Samples are moved into Blobs
  // every few MB to keep the JS heap flat on long shots.
  function mp4Writer(width=1280,height=720,priming=0){
    const video=[],audio=[],stores={v:{list:video,pending:[],size:0},a:{list:audio,pending:[],size:0}};
    let avcC,asc,color;
    const copy=data=>{const b=new Uint8Array(data.byteLength);b.set(ArrayBuffer.isView(data)?new Uint8Array(data.buffer,data.byteOffset,data.byteLength):new Uint8Array(data));return b};
    function add(kind,chunk){
      const bytes=new Uint8Array(chunk.byteLength);chunk.copyTo(bytes);
      const store=stores[kind];
      store.list.push({size:bytes.length,key:chunk.type==='key',at:Math.max(0,chunk.timestamp),data:null});
      store.pending.push(bytes);store.size+=bytes.length;
      if(store.size>4<<20)spill(store);
    }
    function spill(store){
      if(!store.pending.length)return;
      const whole=new Blob(store.pending),first=store.list.length-store.pending.length;
      let at=0;
      for(let i=first;i<store.list.length;i++){store.list[i].data=whole.slice(at,at+store.list[i].size);at+=store.list[i].size}
      store.pending=[];store.size=0;
    }
    const u8=(...a)=>Uint8Array.from(a),u16=n=>u8(n>>>8&255,n&255),u32=n=>u8(n>>>24&255,n>>>16&255,n>>>8&255,n&255);
    const text=t=>Uint8Array.from(t,c=>c.charCodeAt(0));
    function join(parts){
      const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));
      let at=0;for(const p of parts){out.set(p,at);at+=p.length}
      return out;
    }
    const box=(name,...parts)=>{const body=join(parts);return join([u32(body.length+8),text(name),body])};
    const full=(name,flags,...parts)=>box(name,u32(flags),...parts);
    const table=(name,rows,...head)=>{
      const flat=rows.flat(),out=new Uint8Array(flat.length*4),view=new DataView(out.buffer);
      flat.forEach((n,i)=>view.setUint32(i*4,n));
      return full(name,0,...head,u32(rows.length),out);
    };
    const matrix=join([u32(0x10000),u32(0),u32(0),u32(0),u32(0x10000),u32(0),u32(0),u32(0),u32(0x40000000)]);
    const runs=values=>values.reduce((out,v)=>{const l=out.at(-1);if(l&&l[1]===v)l[0]++;else out.push([1,v]);return out},[]);
    function trak(id,list,scale,end,chunks,isVideo){
      const ticks=list.map(x=>Math.round(x.at*scale/1e6));
      const durations=ticks.map((t,i)=>(ticks[i+1]??Math.max(t+1,Math.min(end,isVideo?end:t+1024)))-t);
      if(durations.some(d=>d<=0))throw Error('畫格次序錯誤');
      const length=durations.reduce((a,b)=>a+b,0);
      // The edit list skips the AAC encoder's lead-in and trims its tail to the picture.
      const skip=!isVideo&&priming&&length>priming?priming:0;
      const shown=skip?Math.min(Math.round((length-skip)*1000/scale),Math.round(end*1000/scale)):Math.round(length*1000/scale);
      const descriptor=(tag,...parts)=>{const body=join(parts);return join([u8(tag,body.length),body])};
      const entry=isVideo?
        box('avc1',u8(0,0,0,0,0,0),u16(1),new Uint8Array(16),u16(width),u16(height),u32(0x480000),u32(0x480000),u32(0),u16(1),new Uint8Array(32),u16(24),u16(0xffff),box('avcC',avcC),
          ...(color?[box('colr',text('nclx'),u16(color[0]),u16(color[1]),u16(color[2]),u8(color[3]?128:0))]:[])):
        box('mp4a',u8(0,0,0,0,0,0),u16(1),u32(0),u32(0),u16(1),u16(16),u32(0),u32(48000*65536),
          full('esds',0,descriptor(3,u16(id),u8(0),descriptor(4,u8(0x40,0x15,0,0,0),u32(128000),u32(128000),descriptor(5,asc)),descriptor(6,u8(2)))));
      const counts=chunks.map((c,i)=>[i+1,c.count,1]).filter((r,i,a)=>!i||r[1]!==a[i-1][1]);
      return box('trak',
        full('tkhd',3,u32(0),u32(0),u32(id),u32(0),u32(shown),u32(0),u32(0),u16(0),u16(0),u16(isVideo?0:0x100),u16(0),matrix,u32(isVideo?width*65536:0),u32(isVideo?height*65536:0)),
        ...(skip?[box('edts',full('elst',0,u32(1),u32(shown),u32(skip),u32(0x10000)))]:[]),
        box('mdia',
          full('mdhd',0,u32(0),u32(0),u32(scale),u32(length),u16(0x55c4),u16(0)),
          full('hdlr',0,u32(0),text(isVideo?'vide':'soun'),u32(0),u32(0),u32(0),text('Fish Market\0')),
          box('minf',
            isVideo?full('vmhd',1,u32(0),u32(0)):full('smhd',0,u32(0)),
            box('dinf',full('dref',0,u32(1),full('url ',1))),
            box('stbl',
              full('stsd',0,u32(1),entry),
              table('stts',runs(durations)),
              ...(isVideo?[table('stss',list.flatMap((x,i)=>x.key?[[i+1]]:[]))]:[]),
              table('stsc',counts),
              full('stsz',0,u32(0),u32(list.length),join(list.map(x=>u32(x.size)))),
              table('stco',chunks.map(c=>[c.offset]))))));
    }
    return {
      video(chunk,meta){
        const config=meta?.decoderConfig;
        if(config?.description)avcC=copy(config.description);
        const c=config?.colorSpace;
        if(c?.primaries&&c.transfer&&c.matrix){
          const code={bt709:1,bt470bg:5,smpte170m:6,'iec61966-2-1':13,rgb:0};
          if([c.primaries,c.transfer,c.matrix].every(v=>v in code))color=[code[c.primaries],code[c.transfer],code[c.matrix],c.fullRange];
        }
        add('v',chunk);
      },
      audio(chunk,meta){
        if(meta?.decoderConfig?.description)asc=copy(meta.decoderConfig.description);
        add('a',chunk);
      },
      get frames(){return video.length},
      file(ms){
        if(!video.length||!avcC||!video[0].key||audio.length&&!asc)throw Error('影片資料不完整');
        spill(stores.v);spill(stores.a);
        const videoEnd=Math.round(ms*90),audioEnd=Math.round(ms*48);
        // Interleave one-second chunks.
        const order=[],vChunks=[],aChunks=[];
        let v=0,a=0,size=0;
        for(let limit=1e6;v<video.length||a<audio.length;limit+=1e6){
          for(const [list,chunks,isVideo] of [[video,vChunks,true],[audio,aChunks,false]]){
            let i=isVideo?v:a;const first=i,offset=size;
            while(i<list.length&&list[i].at<limit){order.push(list[i].data);size+=list[i].size;i++}
            if(i>first)chunks.push({offset,count:i-first});
            if(isVideo)v=i;else a=i;
          }
        }
        if(size>0xf0000000)throw Error('影片太大，請分段匯出');
        const ftyp=box('ftyp',text('isom'),u32(512),text('isomiso2avc1mp41'));
        const moov=base=>{
          const shift=chunks=>chunks.map(c=>({...c,offset:c.offset+base}));
          return box('moov',
            full('mvhd',0,u32(0),u32(0),u32(1000),u32(Math.round(ms)),u32(0x10000),u16(0x100),u16(0),u32(0),u32(0),matrix,new Uint8Array(24),u32(audio.length?3:2)),
            trak(1,video,90000,videoEnd,shift(vChunks),true),
            ...(audio.length?[trak(2,audio,48000,audioEnd,shift(aChunks),false)]:[]));
        };
        const base=ftyp.length+moov(0).length+8;
        return new Blob([ftyp,moov(base),u32(size+8),text('mdat'),...order],{type:'video/mp4'});
      }
    };
  }
  // ZIP store mode keeps the encoded video untouched and names files in storyboard order.
export async function archiveClips(files,checkStop){
    const little=(...ns)=>Uint8Array.from(ns.flatMap(([n,size=2])=>Array.from({length:size},(_,j)=>n>>>(8*j)&255)));
    const crcTable=Uint32Array.from({length:256},(_,i)=>{
      for(let k=0;k<8;k++)i=i&1?0xedb88320^(i>>>1):i>>>1;
      return i;
    });
    const parts=[],directory=[];
    let offset=0;
    for(const {name,blob} of files){
      if(offset+blob.size>0xffff0000||files.length>65535)throw Error('ZIP 太大，請逐段下載。');
      let crc=-1;
      for(let pos=0;pos<blob.size;pos+=1048576){
        checkStop();const bytes=new Uint8Array(await blob.slice(pos,pos+1048576).arrayBuffer());
        for(let j=0;j<bytes.length;j++)crc=crcTable[(crc^bytes[j])&255]^(crc>>>8);
      }
      const path=new TextEncoder().encode(name);
      const meta=little([20],[0x800],[0],[0],[33],[~crc,4],[blob.size,4],[blob.size,4],[path.length],[0]);
      const file=new Blob([little([0x04034b50,4]),meta,path,blob]);
      directory.push(little([0x02014b50,4],[20]),meta,little([0],[0],[0],[0,4],[offset,4]),path);
      parts.push(file);offset+=file.size;
    }
    const dir=new Blob(directory);
    return new Blob([...parts,dir,little([0x06054b50,4],[0],[0],[files.length],[files.length],[dir.size,4],[offset,4],[0])],{type:'application/zip'});
  }

// Deterministic output even on devices that render slower than real time.
export async function movie({frame,width,height,seconds,progress,check,audio,shutter}) {
  const config={codec:'avc1.4D401F',width,height,framerate:30,bitrate:6000000,
    latencyMode:'realtime',avc:{format:'avc'}};
  const sound={codec:'mp4a.40.2',numberOfChannels:1,sampleRate:48000,bitrate:128000};
  if(!window.VideoEncoder||!(await VideoEncoder.isConfigSupported(config)).supported)
    throw Error('此瀏覽器未支援 H.264 編碼，試用 Chrome 或輸出 PNG');
  if(audio&&(!window.AudioEncoder||!(await AudioEncoder.isConfigSupported(sound)).supported))
    throw Error('未支援 AAC，請取消環境聲再試');
  const writer=mp4Writer(width,height,/Mac|iPhone|iPad/.test(navigator.userAgent)?2112:0);
  let failure,video,track;
  const error=e=>{failure=e};
  const count=Math.max(1,Math.round(seconds*30));
  const out=document.createElement('canvas');out.width=width;out.height=height;
  const ctx=out.getContext('2d',{alpha:false});
  try{
    video=new VideoEncoder({output:writer.video,error});
    video.configure(config);
    if(audio){
      track=new AudioEncoder({output:writer.audio,error});track.configure(sound);
      for(let i=0;i<audio.length;i+=4800){
        check();
        const buffer=audio.subarray(i,i+4800);
        const chunk=new AudioData({format:'f32',sampleRate:48000,numberOfFrames:buffer.length,
          numberOfChannels:1,timestamp:Math.round(i*1e6/48000),data:buffer});
        track.encode(chunk);chunk.close();
        if(track.encodeQueueSize>16)await track.flush();
      }
      await track.flush();
    }
    for(let i=0;i<count;i++){
      check();if(failure)throw failure;
      const t=i/30;
      const samples=shutter<50?3:shutter<=60?2:1;
      for(let n=0;n<samples;n++){
        const offset=samples===1?0:(n/(samples-1)-.5)/shutter;
        ctx.globalAlpha=1/(n+1);
        ctx.drawImage(frame(Math.max(0,Math.min(seconds,t+offset))),0,0,width,height);
      }
      const packet=new VideoFrame(out,{timestamp:Math.round(t*1e6),duration:33333});
      try{video.encode(packet,{keyFrame:i%60===0})}finally{packet.close()}
      if(video.encodeQueueSize>5)await video.flush();
      progress(i+1,count);
      await new Promise(resolve=>setTimeout(resolve,0));
    }
    await video.flush();check();
    if(failure)throw failure;
    if(writer.frames!==count)throw Error('輸出幀數不符');
    return writer.file(count*1000/30);
  }finally{
    for(const e of [video,track])if(e&&e.state!=='closed')e.close();
  }
}

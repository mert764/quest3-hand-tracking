import { normalizeHand } from './gestures.js';

const VISION_VERSION='0.10.18';
const MODEL_URL='https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
export class DesktopHands {
  constructor({video,canvas,onHands,onStatus,onMessage}){this.video=video;this.canvas=canvas;this.ctx=canvas.getContext('2d');this.onHands=onHands;this.onStatus=onStatus;this.onMessage=onMessage;this.stream=null;this.landmarker=null;this.active=false;this.lastVideoTime=-1;}
  async start(){
    if(!navigator.mediaDevices?.getUserMedia){this.onMessage('Camera access requires HTTPS (or localhost) and a browser with webcam support.');return false;}
    try {
      this.onStatus('Requesting camera');
      this.stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'user',width:{ideal:960},height:{ideal:720}}});
      this.video.srcObject=this.stream; await this.video.play();
      this.onStatus('Loading hand model');
      const vision=await import(`https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VISION_VERSION}/+esm`);
      const files=await vision.FilesetResolver.forVisionTasks(`https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VISION_VERSION}/wasm`);
      const options={baseOptions:{modelAssetPath:MODEL_URL,delegate:'GPU'},runningMode:'VIDEO',numHands:2,minHandDetectionConfidence:.55,minHandPresenceConfidence:.5,minTrackingConfidence:.5};
      try { this.landmarker=await vision.HandLandmarker.createFromOptions(files,options); }
      catch { options.baseOptions.delegate='CPU'; this.landmarker=await vision.HandLandmarker.createFromOptions(files,options); }
      this.active=true; this.onStatus('Camera tracking'); return true;
    }catch(error){this.stop();this.onStatus('Camera unavailable');this.onMessage(error?.name==='NotAllowedError'?'Camera permission was denied. Allow camera access in your browser settings, then try again.':`Could not start hand tracking: ${error?.message||'camera or model unavailable.'}`);return false;}
  }
  update(){
    if(!this.active||!this.landmarker||this.video.readyState<2||this.video.currentTime===this.lastVideoTime)return;
    this.lastVideoTime=this.video.currentTime;
    try{
      const result=this.landmarker.detectForVideo(this.video,performance.now());this.draw(result.landmarks||[]);
      const hands=(result.landmarks||[]).map((lm,i)=>{
        const xyz=lm.map(p=>({x:p.x,y:-p.y,z:p.z}));
        const points={wrist:xyz[0],thumbTip:xyz[4],indexTip:xyz[8],ringTip:xyz[16],pinkyTip:xyz[20],indexMcp:xyz[5],middleMcp:xyz[9],pinkyMcp:xyz[17]};
        const handed=result.handedness?.[i]?.[0]?.categoryName||`Hand ${i+1}`;
        return normalizeHand({id:`desktop-${handed}`,label:handed,points});
      }).filter(Boolean);
      this.onHands(hands);
    }catch(error){this.onStatus('Tracking error');this.onMessage(`Hand tracking paused: ${error.message}`);this.stop();}
  }
  draw(all){const c=this.canvas,ctx=this.ctx,w=this.video.videoWidth,h=this.video.videoHeight;if(!w||!h)return;if(c.width!==w||c.height!==h){c.width=w;c.height=h;}ctx.clearRect(0,0,w,h);ctx.lineWidth=Math.max(2,w/400);ctx.strokeStyle='#b9e27d';ctx.fillStyle='#edffda';const edges=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];for(const lm of all){for(const [a,b]of edges){ctx.beginPath();ctx.moveTo(lm[a].x*w,lm[a].y*h);ctx.lineTo(lm[b].x*w,lm[b].y*h);ctx.stroke();}for(const p of lm){ctx.beginPath();ctx.arc(p.x*w,p.y*h,Math.max(3,w/180),0,Math.PI*2);ctx.fill();}}}
  stop(){this.active=false;this.onHands([]);if(this.stream){for(const track of this.stream.getTracks())track.stop();this.stream=null;}this.video.srcObject=null;this.landmarker?.close();this.landmarker=null;this.ctx.clearRect(0,0,this.canvas.width,this.canvas.height);this.onStatus('Waiting for input');}
}

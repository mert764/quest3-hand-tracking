import { normalizeHand } from './gestures.js';

const JOINTS = Object.freeze({
  wrist: 'wrist', thumbTip: 'thumb-tip', indexTip: 'index-finger-tip',
  ringTip: 'ring-finger-tip', pinkyTip: 'pinky-finger-tip',
  indexMcp: 'index-finger-metacarpal', middleMcp: 'middle-finger-metacarpal',
  pinkyMcp: 'pinky-finger-metacarpal'
});

// Convert each tracked XRHand's world-space joint positions to the shared unitless input format.
export function readXRHands(renderer, frame) {
  const session=renderer.xr.getSession(), reference=renderer.xr.getReferenceSpace();
  if(!session||!reference||!frame)return [];
  const output=[];
  for(const [i,source] of session.inputSources.entries()){
    if(!source.hand)continue;
    const points={};
    for(const [key,jointName] of Object.entries(JOINTS)){
      const joint=source.hand.get(jointName);if(!joint)continue;
      const pose=frame.getJointPose(joint,reference);if(pose)points[key]=pose.transform.position;
    }
    const label=source.handedness&&source.handedness!=='none'?source.handedness:`Hand ${i+1}`;
    const hand=normalizeHand({id:`xr-${label}-${i}`,label,points});if(hand)output.push(hand);
  }
  return output;
}

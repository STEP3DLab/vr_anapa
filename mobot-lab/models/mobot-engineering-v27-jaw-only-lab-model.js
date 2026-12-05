// Apply the documented visible jaw-edge motif without the v24b actuator experiment.
import {makeMobot} from './mobot-engineering-v25-jaw-edge-lab-model.js';
export function makeMobotV27Lab(T,quality='mobile',targetTrackPitch=0,jawEdgeDepth=.010){
  return makeMobot(T,quality,{jawEdgeTrial:true,fixedActuatorLengths:false,targetTrackPitch,jawEdgeDepth});
}

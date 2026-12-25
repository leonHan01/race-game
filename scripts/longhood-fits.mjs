// Source coordinates normalised to 4600 units of length. Front and rear
// refer to wheel centres along the donor Z axis after any yaw correction.
// Keys are material slots except where the exporter collapsed separate meshes.
const P='paint', G='Tinted glass', D='Daylight', B='Brake', C='Bright rim', R='Recess', F='Forged', S='Smoked';
export const fits={
  slrmclaren:{
    file:'4eb0a08.zip',x:953,front:-961,rear:-3628,hub:332,width:950,
    slots:{6:F,8:B,16:P,17:R,19:P,21:C,39:R,49:R,50:G,52:D,54:S,55:R,56:B,57:F,60:C,
      61:C,62:F,63:R,64:C,66:C,67:S,72:C,73:F,74:R},
  },
  rxvision:{
    file:'a12b2f7.zip',x:0,front:1346,rear:-1485,hub:246,width:1004,
    slots:{0:F,2:R,3:R,4:R,7:C,8:R,9:F,10:D,11:C,12:R,16:B,19:B,22:G,27:P,34:F,36:R,37:C,39:R,50:P,51:R},
    omit:i=>[0,10,19,81].includes(i),
  },
  f12berlinetta:{
    file:'bd9649e.zip',yaw:Math.PI/2,x:-7,front:1407,rear:-1313,hub:357,width:961,
    slots:{4:R,5:C,6:F,7:P,8:R,9:S,11:D,12:R,13:F,21:G,26:C,30:C,32:C,37:G,38:C,39:F,40:R,41:R,42:F,47:B},
    omit:(i,k)=>i===26||k===5&&![5,17,18,19,20,21].includes(i),
    surface:(k,mat,p)=>(k===4||k===8)&&p.z>.94&&p.z<1.64&&p.y>.794&&Math.abs(p.x)>.74
      ?P:k===9&&p.z<0?D:k===37&&p.y<.9?B:mat,
  },
  supraa90: {
    file:'86f6095.glb',x:-9,front:1295,rear:-1295,hub:360,width:989,
    slots:{1:R,5:F,10:R,13:C,30:F,31:G,32:B,33:'Garnet lens',35:C,36:R,38:C,39:D,41:P,43:F,47:R,48:B,
      49:R,50:S,51:C,52:F,53:R,54:B,55:F,66:D},
    omit:(i,k)=>k===31&&![41,58,66].includes(i),
  },
  one77: {
    file:'57d0b90.zip',yaw:Math.PI/2,x:0,front:1433,rear:-1372,hub:357,width:1001,
    slots:{0:P,1:C,2:G,3:R,5:C,6:B,7:C,8:S,9:D,10:C,13:D},omit:i=>i===2,
  },
  alfa8c:{
    file:'f866f83.glb',x:-3,front:1375,rear:-1429,hub:-320,width:999,
    slots:{0:P,1:G,2:C,3:B,4:R,5:F,6:C,7:R,8:S,9:F,10:D,11:C,12:R},
    omit:i=>i===17||i===19,
    surface:(k,mat,p)=>k===1&&(p.z< -1.52||p.z>1.52&&p.y<.946)?null:mat,
  },
  corvettec7:{
    file:'f41e151.glb',x:27,front:-1555,rear:1171,hub:318,width:1004,
    slots:{0:S,1:D,2:B,3:D,5:F,6:C,7:R,8:P,9:F,10:R,11:R,15:F,16:C,17:R,18:R,19:B,20:R,21:C,22:G},
    surface:(k,mat,p)=>k===1&&p.z>0?B:mat,
  },
  sagaris:{
    file:'57450d2.zip',roof:1217,x:0,front:1362,rear:-1115,hub:337,width:1000,
    slots:{1:P,2:F,3:R,4:S,5:G,6:F,7:C,9:'Graphite'},omit:i=>[3,5,6,11].includes(i),
    surface:(k,mat,p)=>k===5&&Math.abs(p.z)>1.43?(p.z>0?B:D):mat,
  },
  ferrariroma:{
    file:'d830f72.zip',x:0,front:1316,rear:-1385,hub:335,width:1026,
    slots:{0:P,1:G,2:D,3:B,4:R},omit:i=>i>4,
    surface:(k,mat,p)=>k===1&&p.y<.73?F:mat,
  },
  db7zagato:{
    file:'0b6734a.zip',x:0,front:1221,rear:-1396,hub:345,width:954,
    slots:{1:F,5:C,6:R,8:R,9:P,13:F,16:G,18:C,19:C,20:D,21:D,22:S,23:R,24:F,25:B,26:S,28:C,29:B,30:C,34:D,36:C,45:R},
    omit:(i,k)=>k===16&&i>83,
    surface:(k,mat,p)=>k===26?(p.z<0?D:B):mat,
  },
  z4e86:{
    file:'44cfe57.zip',x:0,front:1369,rear:-1442,hub:341,width:981,byIndex:true,
    slots:{0:R,1:F,2:F,4:R,6:D,7:R,16:C,17:G,18:G,19:F,20:B,22:G,23:P},
  },
};

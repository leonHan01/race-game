import type { CollectionSpray } from '../content/collection-sprays';
import type { SprayPattern } from '../content/spray-patterns';

type Classic = Exclude<SprayPattern,'none' | CollectionSpray>;
const white = '#fbfdff', red = '#db1431', navy = '#0c1936';

// Fine print goes over the broad colour panels but under the outward-facing
// lettering. Coordinates follow the same nose-to-tail scale as the swatches.
export function classicDetails(ctx: CanvasRenderingContext2D, id: Classic) {
  ctx.save();
  const fill = (d: string, color: string | CanvasGradient) => {
    ctx.fillStyle = color;
    ctx.fill(new Path2D(d));
  };
  const stroke = (d: string, color: string, width: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke(new Path2D(d));
  };
  const clip = (d: string) => ctx.clip(new Path2D(d));
  const fade = (x: number, y: number, dx: number, dy: number, ...colors: string[]) => {
    const gradient = ctx.createLinearGradient(x,y,x+dx,y+dy);
    colors.forEach((color,i) => gradient.addColorStop(i/(colors.length-1),color));
    return gradient;
  };
  switch (id) {
    case 'endurance':
      // The red slashes begin under the vents and resume on the tail.
      fill('M96 119L284 168L257 168L82 126Z M288 198L376 176L319 199Z',red);
      stroke('M26 302L80 314L128 377M714 347L759 315L959 227','#c4d6ec',3);
      fill('M879 359L1000 235V390H895Z',fade(877,335,107,-25,'#e9002700','#b2052e','#eb0e31'));
      for (let i=0; i<10; i++) stroke(`M${941+i*6} 264l-51 67`, '#f7e6ef', 3-i*.25);
      break;
    case 'glacier':
      fill('M283 350L432 350L354 373L496 356L401 394H262Z M690 308L733 273L675 351L565 368Z','#1754bb');
      stroke('M0 313L486 333C640 336 688 120 834 207S954 279 1000 222','#143381',3);
      stroke('M0 100L193 109L269 141M0 106L141 113L174 124M472 143L803 169L935 195',red,3);
      fill('M293 226H334L330 322H293Z',white);
      fill('M613 307H670V327H613Z','#e72123');
      break;
    case 'acid':
      fill('M0 194L243 119L324 190L189 153Z M311 351L642 344L384 365Z M667 243L949 139L785 214Z',
        fade(141,151,620,61,'#022835','#39b936','#d6ff21','#006438'));
      stroke('M4 157L198 104L369 212L555 231L861 201M302 391L601 380L765 339','#09382e',3);
      clip('M28 314L247 184L345 235L359 342L173 265L23 382Z M636 335L979 188L1000 253L754 363Z');
      for (let i=0; i<50; i++) stroke(`M${i*22} 164l-164 216`,'#0e603e87',4+i%4*2);
      break;
    case 'heritage':
      stroke('M0 94C189 35 352 141 481 172S767 32 1000 20','#192f68',6);
      stroke('M0 143C164 102 310 132 449 192S721 69 1000 94',white,4);
      stroke('M0 183C195 126 333 177 440 205S721 79 1000 116','#001f54',5);
      fill('M440 219Q552 173 639 256L564 249L598 333L563 330Q551 231 440 219Z','#0557a1');
      stroke('M456 217Q546 197 572 330','#47bded',9);
      stroke('M455 215Q530 201 556 329','#142f64',5);
      fill('M627 290Q724 163 949 377L856 328Q697 240 627 290Z','#022658');
      break;
    case 'sunset':
      fill('M322 353L695 301L467 374L273 391Z M0 276L72 240L0 329Z',
        fade(300,360,301,-28,'#f9c40f','#ff7910','#ffb521'));
      stroke('M301 230L754 157L909 155M314 365L635 320','#fff189',3);
      fill('M34 315H109V336H34Z M416 358H482V379H416Z',navy);
      break;
    case 'prism':
      fill('M0 93L275 180L231 153L0 64Z M0 365L296 380L144 387H0Z','#0a3069');
      stroke('M0 101L198 166L298 182M349 388L669 378Q695 378 701 349L762 227','#f94828',4);
      for (let i=0;i<7;i++) fill(`M${149+i*16} 184l16 -18h9l-18 20Z`,i%2?red:navy);
      break;
    case 'bubble':
      fill('M0 193Q180 99 317 199L245 179Q156 143 0 210Z M667 311Q782 300 982 225L976 258Q809 293 667 311Z',white);
      fill('M319 380Q543 315 767 293T992 248L1000 338L644 361L329 403Z',
        fade(443,304,12,88,'#22cffa','#0087dc','#043698'));
      stroke('M308 373Q567 300 802 280M6 216Q151 114 312 203','#79e5ff',5);
      break;
    case 'mosaic':
      // Smaller broken tiles cross the colour boundaries of the large blocks.
      for (let i=0; i<42; i++) {
        const x = 267+(i*73)%494, y=205+(i*37)%137-(x-267)*.083;
        const color = x<346 ? '#e6f3ff' : x>679 ? '#ff3345' : ['#102356','#36bdfc','#013fa4'][i%3];
        fill(`M${x} ${y}l${17+i%4*9} -3v13l-${17+i%4*9} 3Z`,color+'ae');
      }
      fill('M729 220L777 184L943 169L883 185H829L803 209Z M840 203L973 188V200L905 208Z','#ff3546');
      break;
    case 'panther':
      fill('M0 151L525 163L925 141L1000 256L764 211L570 257L0 247Z',
        fade(410,152,0,108,'#b8c2d000','#d0d6de63','#19243800'));
      stroke('M0 86H991M301 347L595 355L721 342','#8497a8',2);
      fill('M407 206H471V223H407Z M640 315L652 306L664 317L650 348Z',white);
      stroke('M645 318L651 333L660 316L649 320Z','#1e2935',3);
      break;
    case 'tricolore':
      stroke('M0 292Q168 184 317 219L569 229L701 185','#fbfbf4',4);
      stroke('M0 319Q151 212 291 241L534 239L672 204','#133127',3);
      fill('M336 268L679 234L617 268L379 281Z M18 349L112 307L43 352Z','#9f0916');
      fill('M440 286L453 277L466 286L453 296Z M785 170H895V196H785Z',white);
      fill('M447 287L452 278L457 287L452 295Z','#00a554');
      break;
    case 'orchid':
      fill('M307 335Q489 332 623 222Q712 161 970 126Q697 186 666 245Q577 324 307 335Z',
        fade(306,325,471,-96,'#502677','#b767c9','#edd0f0','#895399'));
      stroke('M295 352Q513 335 616 235T946 122','#f5e4fd',4);
      stroke('M0 99L217 171L281 191M295 371Q498 371 702 326','#ba80df',4);
      stroke('M683 225L822 187M684 252L816 216','#fbe795',3);
      break;
    case 'champagne':
      stroke('M8 287L273 241L736 180L973 155M310 349L596 301L709 241','#fff0bc',3);
      fill('M0 331L99 249L67 351L0 364Z M737 302L953 223L858 274Z','#947739');
      fill('M621 330H678V351H621Z','#25874e');
      break;
    case 'ember':
      fill('M389 374L441 337L717 207L873 164L717 218L452 350L438 405H397Z',
        fade(398,360,299,-115,'#ff4100','#f38a0f','#ffbf25'));
      stroke('M0 110L184 122L270 162M392 380L438 347L737 215L880 161','#ffd667',3);
      fill('M303 243H365V268H303Z M41 320H99V341H41Z','#ffbd0e');
      break;
    case 'summit':
      stroke('M280 257Q309 216 393 214L961 166','#123c79',4);
      stroke('M304 363Q377 244 414 240L720 211',white,3);
      fill('M302 190L397 149L674 124L869 169L710 147L413 168Z','#afbaca');
      fill('M319 369L427 358L485 371L585 350L439 381Z','#253960');
      break;
    case 'claw':
      clip('M0 309L74 116L316 187L513 101L741 196L1000 110V384H0Z');
      for (let i=0; i<62; i++) {
        const x=i*197%1003, y=125+i*67%263;
        fill(`M${x} ${y}l86 -33l-58 30l13 11l-88 47l62 -49Z`,i%3?'#06080dac':'#999da633');
      }
      break;
    case 'papaya':
      fill('M378 375L382 312L429 253L479 255Q538 355 633 343L538 376L444 350Z',
        fade(388,310,136,17,'#ffab22','#c95508','#f5860a'));
      stroke('M315 221L609 213Q717 210 759 302Q593 374 562 354L480 270','#ffcf76',4);
      stroke('M350 375L350 309L384 253M537 281Q549 329 597 325L701 292','#f8faff',4);
      fill('M459 212L680 202L646 223L516 226Z','#f28b0f');
      break;
    case 'alpina':
      fill('M494 241L579 241L645 279L586 333L497 334Z','#00be28');
      stroke('M0 387L325 362L611 350L1000 359M304 215L731 184L988 224',white,3);
      for (let i=0; i<3; i++) stroke(`M0 ${102+i*7}L300 ${151+i*4}L446 ${141+i*3}`,'#133573',2.8);
      fill('M632 213L670 202L694 215L670 230Z M681 219H747V228H681Z','#0072b8');
      break;
    case 'viper':
      stroke('M0 72H983M386 371H666','#1c4b80',2.5);
      fill('M421 347L580 212L669 197L502 343Z','#d7e3ed88');
      fill('M600 198L614 209L623 193L628 211L643 202L637 221L618 231L601 220Z','#922139');
      stroke('M604 215L633 214M610 219L626 220',white,2);
      break;
    case 'aureate':
      fill('M12 175Q214 64 319 242L373 309Q296 213 214 190L40 267Z M367 337L616 320Q659 315 677 263L707 203L672 352L452 390Z',
        fade(0,182,0,189,'#fff999','#ffce26','#b77907','#fff67e'));
      fill('M274 209L588 226L534 312L392 320Z',fade(453,222,0,89,'#424651','#252832','#111118'));
      stroke('M0 189Q168 98 300 244L368 327Q399 348 631 323','#ffe776',4);
      break;
    case 'brooklands':
      stroke('M0 215Q183 149 370 288Q468 353 769 347L990 286','#fef5dc',3);
      stroke('M0 243Q177 173 358 307Q456 380 743 367L1000 300','#667f69',4);
      for (const [x,y] of [[552,231],[921,292]]) {
        fill(`M${x} ${y}l-29 -14l6 24l23 21l23 -21l6 -24Z`,'#ece7d0');
        stroke(`M${x} ${y+22}v-16m-16 -9l16 12l16 -12m-32 8l16 14l16 -14`,'#354337',3);
      }
      break;
    case 'spectrum':
      fill('M335 383L681 344L553 377L352 398Z',
        fade(335,360,328,0,'#ee3044','#ffe386','#fbffff','#0559c5'));
      for (let i=0; i<7; i++) {
        const x=112+i*53;
        fill(`M${x} ${247-i*5}l27 -1l-21 17h-34Z M${x-22} ${272-i*5}h32l-19 14h-35Z`,i%2?'#9899a14d':'#25262f91');
      }
      break;
    case 'corsa':
      stroke('M292 201L426 354L537 358M299 196L441 353M318 226H592','#a58722',3);
      fill('M84 301L117 257L104 340L10 377Z','#ffca18');
      stroke('M0 166L105 114L275 91M642 197L812 176L901 198','#ffe26a',3);
      break;
    case 'hex':
      stroke('M0 300L165 226L277 232L303 218M0 349L129 273L231 260M676 195L925 174L994 220','#1c2432',5);
      stroke('M343 365L603 345L674 246L850 234','#f04a4a',3);
      fill('M56 289L228 201L168 255Z M853 289L981 238L951 296Z','#0a131a4a');
      break;
    case 'dakar':
      fill('M521 188L688 123L991 207L897 180L786 194L622 169Z',
        fade(585,178,382,-4,'#27292f','#b0b6b9','#c27946','#613728'));
      for (let i=0; i<8; i++) {
        const x=535+i*49;
        fill(`M${x} 166l23 -22l18 6l-23 23Z`,i%2?'#171920':'#d6dbe2');
      }
      stroke('M0 335L523 308Q508 185 638 174M221 368L465 352','#fc2639',4);
      break;
    case 'slipstream':
      fill('M2 286L250 163L524 80L813 167L951 218L505 228L354 169L13 302Z',
        fade(0,144,0,100,'#051657','#1152e5','#2f71fc','#051863'));
      stroke('M0 252L268 155L491 218L856 202M594 272L789 314','#89c5ff',4);
      fill('M877 136L996 109V187L925 214Z','#121627');
      fill('M923 157l13 -12l13 12l-13 13Z M8 317L64 296L58 322L5 336Z','#11bc61');
      break;
    case 'lagoon':
      stroke('M0 379L214 361L593 367L974 346M29 165L105 131L275 142','#00ced0',3);
      fill('M283 249L366 220L408 234L366 278L379 238L269 289Z M929 181L975 205L953 300Z','#061923');
      for (let i=0; i<12; i++) stroke(`M${152+9*i} 148l-26 18`,'#b7ff40',1.7);
      break;
    case 'outback':
      for (let i=0; i<19; i++) {
        const x=26+i*55;
        stroke(`M${x} 206l49 -63l-22 64M${x} 364l-38 40l80 -37`,'#787e8d77',2);
      }
      stroke('M150 232L681 194M295 265L607 250L690 201',white,3);
      fill('M579 256L667 254L641 343L586 337Z','#151720');
      break;
  }
  ctx.restore();
}

// The ribbon carries bed clearance, wake strength, distance upstream and
// channel slope. Two travelling wave scales share the Blender slope tile.
export const graniteStream = `
  vec3 eye = normalize(cameraPosition - landscapePosition);
  float depth = max(0., streamInfo.x);
  float shoal = 1. - smoothstep(.025,.18,depth);
  vec2 along = vec2(streamCoord.x, streamInfo.z);
  float eddy = texture2D(weather, along / vec2(7.,18.) + vec2(0.,clockTime*.052)).r - .5;
  vec2 flow = (along + vec2(.58*eddy, .77*clockTime + .11*streamCoord.y)) / 6.;
  vec3 ripple = texture2D(currentMap, flow).rgb;
  vec3 ripple2 = lightweight ? vec3(.5,.5,0.) :
    texture2D(currentMap, flow * vec2(-1.68,1.94) + vec2(.043,-.069)*clockTime).rgb;
  vec2 slope = ripple.rg - .5 + (ripple2.rg - .5) * vec2(-.47,.47);
  slope *= currentReady ? .31 + .19 * shoal + .35 * streamInfo.y : 0.;
  vec2 axis = normalize(vec2(streamInfo.w,1.));
  vec2 wave = mat2(axis.y,-axis.x,axis.x,axis.y) * slope;
  vec3 waterNormal = normalize(vec3(wave.x,1.,wave.y));
  vec3 reflected = reflect(-eye, waterNormal);
  float fresnel = .04 + .90 * pow(1.-clamp(dot(eye,waterNormal),0.,1.),4.);
  float openSky = smoothstep(.04,.42,reflected.y + .16*eddy);
  vec3 reflection = mix(vec3(.048,.094,.073) * sunlight, bottom, openSky);
  outgoingLight = mix(outgoingLight * (.86 + .34*eddy), reflection, fresnel);
  float sparkle = max(0.,dot(reflected,sunDirection));
  outgoingLight += sunlight * (.34*pow(sparkle,52.) + 1.65*pow(sparkle,390.));
  float broken = ripple.b + .53*ripple2.b + .25*eddy;
  float froth = smoothstep(.22,.81,broken + .37*streamInfo.y)
              * min(1., .08 + .51*shoal + 1.46*streamInfo.y);
  outgoingLight = mix(outgoingLight, vec3(.74,.85,.82)*sunlight, froth);
  float absorption = .14 + .57 * smoothstep(.01,.39,depth);
  diffuseColor.a *= mix(absorption,1.,max(froth,fresnel)) * smoothstep(0.,.026,depth);
`;

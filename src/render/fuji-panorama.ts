// Reserve the central 5/8 of the panorama for the opening straight. The
// return leg uses the remaining texels for the lower ridges around the lake.
export const fujiProjection = { width: 4096, rows: 416, halfAngle: .78, halfU: .3125, height: .26 };
const { halfAngle, halfU, height } = fujiProjection;

export const fujiUV = `
  vec2 fujiUV(vec3 ray, float elevation, float parallax) {
    vec2 directionXZ = ray.xz + cameraPosition.xz * (6.2831853 * parallax);
    float bearing = atan(directionXZ.x, -directionXZ.y);
    float outer = max(0., abs(bearing) - ${halfAngle});
    float u = min(abs(bearing), ${halfAngle}) * ${halfU / halfAngle}
            + outer * ${(.5 - halfU) / (Math.PI - halfAngle)};
    return vec2(.5 + sign(bearing) * u, elevation / ${height});
  }
`;

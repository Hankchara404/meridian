import * as THREE from "three";

export type Place = {
  id: string;
  name: string;
  region: string;
  lat: number;
  lon: number;
  note: string;
  /** Camera azimuth that frames this place. */
  theta: number;
  /** Camera polar angle that frames this place. */
  phi: number;
};

function vectorFromLatLon(lat: number, lon: number, radius: number) {
  const phi = THREE.MathUtils.degToRad(90 - lat);
  const theta = THREE.MathUtils.degToRad(lon + 180);
  const sinPhi = Math.sin(phi);
  return new THREE.Vector3(
    -radius * Math.cos(theta) * sinPhi,
    radius * Math.cos(phi),
    radius * Math.sin(theta) * sinPhi,
  );
}

function place(
  id: string,
  name: string,
  region: string,
  lat: number,
  lon: number,
  note: string,
): Place {
  const dir = vectorFromLatLon(lat, lon, 1);
  return {
    id,
    name,
    region,
    lat,
    lon,
    note,
    phi: Math.acos(THREE.MathUtils.clamp(dir.y, -1, 1)),
    theta: Math.atan2(dir.x, dir.z),
  };
}

export const PLACES: Place[] = [
  place(
    "banff",
    "Banff",
    "Canada",
    51.1784,
    -115.5708,
    "Turquoise lakes held under a wall of rock.",
  ),
  place(
    "sedona",
    "Sedona",
    "United States",
    34.8697,
    -111.761,
    "Red rock catching the last of the day.",
  ),
  place(
    "cusco",
    "Cusco",
    "Peru",
    -13.532,
    -71.9675,
    "High stone streets in thin Andean air.",
  ),
  place(
    "reykjavik",
    "Reykjavík",
    "Iceland",
    64.1466,
    -21.9426,
    "Harbor light under a low arctic sun.",
  ),
  place(
    "lisbon",
    "Lisbon",
    "Portugal",
    38.7223,
    -9.1393,
    "Hills, tiles, and a river going gold.",
  ),
  place(
    "marrakech",
    "Marrakech",
    "Morocco",
    31.6295,
    -7.9811,
    "Ochre walls around quiet courtyard gardens.",
  ),
  place(
    "cape-town",
    "Cape Town",
    "South Africa",
    -33.9249,
    18.4241,
    "A city folded between ocean and mountain.",
  ),
  place(
    "santorini",
    "Santorini",
    "Greece",
    36.3932,
    25.4615,
    "Caldera cliffs above a deep blue bowl.",
  ),
  place(
    "petra",
    "Petra",
    "Jordan",
    30.3285,
    35.4444,
    "Rose stone cut into a desert canyon.",
  ),
  place(
    "kyoto",
    "Kyoto",
    "Japan",
    35.0116,
    135.7681,
    "Temple roofs, cedar shade, evening bells.",
  ),
  place(
    "ubud",
    "Ubud",
    "Indonesia",
    -8.5069,
    115.2625,
    "River valleys and green terraces inland.",
  ),
  place(
    "sydney",
    "Sydney",
    "Australia",
    -33.8688,
    151.2093,
    "Harbor light on a wide Pacific bay.",
  ),
  place(
    "queenstown",
    "Queenstown",
    "New Zealand",
    -45.0312,
    168.6626,
    "A glacial lake under sharp peaks.",
  ),
];

export function formatCoord(lat: number, lon: number) {
  const ns = lat >= 0 ? "N" : "S";
  const ew = lon >= 0 ? "E" : "W";
  const latText = `${Math.abs(lat).toFixed(1)}° ${ns}`;
  const lonText = `${Math.abs(lon).toFixed(1)}° ${ew}`;
  return `${latText}   ${lonText}`;
}

export function markerPosition(lat: number, lon: number, radius: number) {
  return vectorFromLatLon(lat, lon, radius);
}
